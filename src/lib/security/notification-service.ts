import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { AppNotification, UserRole } from "@/types/civic";
import { isCoordinatorAuthorizedForWard } from "@/lib/firestore/validation";

export type NotificationEventType =
  | "issue_submitted"
  | "worker_assigned"
  | "issue_status_or_priority_changed"
  | "completion_proof_submitted";

const ISSUE_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

export interface IssueForNotification {
  id?: string;
  title?: unknown;
  ward?: unknown;
  status?: unknown;
  priority?: unknown;
  reportedById?: unknown;
  reportedByUid?: unknown;
  assignedToId?: unknown;
  assignedToName?: unknown;
  assignedTo?: unknown;
}

export interface NotificationEmitDeps {
  verifySameOrigin: (request: NextRequest) => boolean;
  requireApiRole: (
    request: NextRequest,
    allowedRoles: UserRole[]
  ) => Promise<
    | { session: ServerSessionUser; errorResponse?: never }
    | { session?: never; errorResponse: NextResponse }
  >;
  getIssueById: (issueId: string) => Promise<IssueForNotification | null>;
  getUserAuthzById: (
    uid: string
  ) => Promise<{ authorizedWards?: string[] } | null>;
  getCoordinatorsForWard: (ward: string) => Promise<string[]>;
  writeNotificationsIdempotent: (
    notifications: AppNotification[]
  ) => Promise<{ created: number; deduplicated: number }>;
  now?: () => Date;
}

function sanitizeDedupeKey(raw: unknown): string {
  if (typeof raw !== "string") return "default";
  return raw.replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 64) || "default";
}

export async function handleEmitNotificationRequest(
  request: NextRequest,
  deps: NotificationEmitDeps
): Promise<NextResponse> {
  if (!deps.verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  const authCheck = await deps.requireApiRole(request, [
    "resident",
    "worker",
    "coordinator",
  ]);
  if (authCheck.errorResponse) {
    return authCheck.errorResponse;
  }

  const { session } = authCheck;

  let body: {
    eventType?: unknown;
    issueId?: unknown;
    dedupeKey?: unknown;
  };
  try {
    body = (await request.json()) as {
      eventType?: unknown;
      issueId?: unknown;
      dedupeKey?: unknown;
    };
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const eventType =
    body.eventType === "issue_submitted" ||
    body.eventType === "worker_assigned" ||
    body.eventType === "issue_status_or_priority_changed" ||
    body.eventType === "completion_proof_submitted"
      ? body.eventType
      : null;

  if (!eventType) {
    return NextResponse.json(
      { success: false, error: "Invalid notification eventType." },
      { status: 400 }
    );
  }

  const issueId = typeof body.issueId === "string" ? body.issueId.trim() : "";
  if (!issueId || !ISSUE_ID_REGEX.test(issueId)) {
    return NextResponse.json(
      { success: false, error: "Valid issueId is required." },
      { status: 400 }
    );
  }

  const issue = await deps.getIssueById(issueId);
  if (!issue) {
    return NextResponse.json(
      { success: false, error: "Issue not found." },
      { status: 404 }
    );
  }

  const ward = typeof issue.ward === "string" ? issue.ward : "";
  const title = typeof issue.title === "string" ? issue.title : "Sanitation Issue";
  const reporterUid =
    typeof issue.reportedById === "string" && issue.reportedById
      ? issue.reportedById
      : typeof issue.reportedByUid === "string"
      ? issue.reportedByUid
      : "";
  const assignedToId =
    typeof issue.assignedToId === "string" ? issue.assignedToId : "";

  // Verify actor permissions per event type
  if (eventType === "issue_submitted") {
    if (reporterUid !== session.uid) {
      return NextResponse.json(
        { success: false, error: "Forbidden: only the issue reporter can emit this event." },
        { status: 403 }
      );
    }
  } else if (
    eventType === "worker_assigned" ||
    eventType === "issue_status_or_priority_changed"
  ) {
    if (session.role !== "coordinator") {
      return NextResponse.json(
        { success: false, error: "Forbidden: coordinator role required." },
        { status: 403 }
      );
    }
    const authz = await deps.getUserAuthzById(session.uid);
    if (
      !isCoordinatorAuthorizedForWard(
        {
          role: session.role,
          ward: session.ward,
          authorizedWards: authz?.authorizedWards,
        },
        ward
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden: coordinator is not authorized for this ward." },
        { status: 403 }
      );
    }
  } else if (eventType === "completion_proof_submitted") {
    if (assignedToId !== session.uid) {
      return NextResponse.json(
        { success: false, error: "Forbidden: only the assigned worker can emit this event." },
        { status: 403 }
      );
    }
  }

  const nowIso = (deps.now ? deps.now() : new Date()).toISOString();
  const dedupeKey = sanitizeDedupeKey(body.dedupeKey);
  const notifications: AppNotification[] = [];

  if (eventType === "issue_submitted") {
    const coordUids = await deps.getCoordinatorsForWard(ward);
    for (const uid of coordUids) {
      notifications.push({
        id: `${eventType}__${issueId}__${uid}__${dedupeKey}`,
        userId: uid,
        issueId,
        title: "New Sanitation Issue Reported",
        message: `"${title}" was reported in ${ward || "your ward"}.`,
        isRead: false,
        createdAt: nowIso,
      });
    }
  } else if (eventType === "worker_assigned") {
    if (assignedToId) {
      notifications.push({
        id: `${eventType}__${issueId}__${assignedToId}__${dedupeKey}`,
        userId: assignedToId,
        issueId,
        title: "New Task Assigned",
        message: `You have been assigned to "${title}".`,
        isRead: false,
        createdAt: nowIso,
      });
    }
  } else if (eventType === "issue_status_or_priority_changed") {
    if (reporterUid && reporterUid !== session.uid) {
      notifications.push({
        id: `${eventType}__${issueId}__${reporterUid}__${dedupeKey}`,
        userId: reporterUid,
        issueId,
        title: "Issue Updated",
        message: `Your report "${title}" was updated (status: ${String(issue.status || "updated")}, priority: ${String(issue.priority || "medium")}).`,
        isRead: false,
        createdAt: nowIso,
      });
    }
  } else if (eventType === "completion_proof_submitted") {
    const coordUids = await deps.getCoordinatorsForWard(ward);
    for (const uid of coordUids) {
      notifications.push({
        id: `${eventType}__${issueId}__${uid}__${dedupeKey}`,
        userId: uid,
        issueId,
        title: "Completion Proof Submitted",
        message: `Cleanup proof was submitted for "${title}" and is awaiting verification.`,
        isRead: false,
        createdAt: nowIso,
      });
    }
  }

  const result = await deps.writeNotificationsIdempotent(notifications);
  return NextResponse.json({
    success: true,
    created: result.created,
    deduplicated: result.deduplicated,
  });
}
