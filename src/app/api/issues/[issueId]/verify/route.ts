import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireApiRole, verifySameOrigin } from "@/lib/auth/server";
import {
  isCoordinatorAuthorizedForWard,
  isValidStatusTransition,
  validateCompletionEvidence,
} from "@/lib/firestore/validation";
import type { IssueStatus } from "@/types/civic";

interface VerifyActionBody {
  decision?: "resolve" | "reject";
  rejectionReason?: string;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ issueId: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  const authCheck = await requireApiRole(request, ["coordinator"]);
  if (authCheck.errorResponse) {
    return authCheck.errorResponse;
  }

  const { session } = authCheck;
  const { issueId } = await context.params;

  if (!issueId || typeof issueId !== "string") {
    return NextResponse.json(
      { success: false, error: "Invalid issueId." },
      { status: 400 }
    );
  }

  let body: VerifyActionBody;
  try {
    body = (await request.json()) as VerifyActionBody;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const decision = body.decision;
  if (decision !== "resolve" && decision !== "reject") {
    return NextResponse.json(
      { success: false, error: "Decision must be 'resolve' or 'reject'." },
      { status: 400 }
    );
  }

  const rejectionReason = body.rejectionReason?.trim() || "";
  if (decision === "reject" && rejectionReason.length === 0) {
    return NextResponse.json(
      { success: false, error: "Rejection reason is required." },
      { status: 400 }
    );
  }

  try {
    const adminDb = getAdminDb();
    const issueRef = adminDb.collection("issues").doc(issueId);
    const userRef = adminDb.collection("users").doc(session.uid);
    const now = new Date().toISOString();

    const result = await adminDb.runTransaction(async (tx) => {
      const [issueSnap, userSnap] = await Promise.all([
        tx.get(issueRef),
        tx.get(userRef),
      ]);

      if (!issueSnap.exists) {
        return { status: 404, error: "Issue not found." };
      }

      const issue = issueSnap.data()!;
      const userData = userSnap.exists ? userSnap.data()! : {};
      const authorizedWards = Array.isArray(userData.authorizedWards)
        ? (userData.authorizedWards as string[])
        : undefined;

      if (
        !isCoordinatorAuthorizedForWard(
          { role: session.role, ward: session.ward, authorizedWards },
          String(issue.ward || "")
        )
      ) {
        return {
          status: 403,
          error: "Forbidden: coordinator is not authorized for this ward.",
        };
      }

      const currentStatus = issue.status as IssueStatus;
      const targetStatus: IssueStatus =
        decision === "resolve" ? "resolved" : "in_progress";

      if (
        currentStatus !== "pending_verification" ||
        !isValidStatusTransition(currentStatus, targetStatus)
      ) {
        return {
          status: 409,
          error: `Invalid status transition from '${currentStatus}' to '${targetStatus}'.`,
        };
      }

      if (decision === "resolve") {
        if (issue.assignedToId === session.uid) {
          return {
            status: 403,
            error: "Forbidden: assigned worker cannot verify their own task.",
          };
        }

        const evidenceCheck = validateCompletionEvidence(issue);
        if (!evidenceCheck.valid) {
          return { status: 400, error: evidenceCheck.reason };
        }
      }

      const existingHistory = Array.isArray(issue.activityHistory)
        ? issue.activityHistory
        : [];
      const eventEntry = {
        id: `evt-${Date.now()}`,
        timestamp: now,
        actor: session.fullName,
        action:
          decision === "resolve"
            ? "Verified completion and resolved issue"
            : `Verification rejected: ${rejectionReason}`,
      };

      const issueUpdate: Record<string, unknown> = {
        status: targetStatus,
        updatedAt: now,
        activityHistory: [...existingHistory, eventEntry],
      };

      if (decision === "resolve") {
        issueUpdate.closedAt = now;
      } else {
        issueUpdate.rejectionReason = rejectionReason;
      }

      tx.update(issueRef, issueUpdate);

      // Write immutable audit log
      const auditRef = adminDb.collection("auditLogs").doc();
      tx.set(auditRef, {
        id: auditRef.id,
        issueId,
        ward: issue.ward,
        actorUid: session.uid,
        actorRole: session.role,
        action: decision === "resolve" ? "issue_resolved" : "verification_rejected",
        fromStatus: currentStatus,
        toStatus: targetStatus,
        createdAt: now,
      });

      // Notify assigned worker (and reporter on resolution)
      if (typeof issue.assignedToId === "string" && issue.assignedToId.length > 0) {
        const workerNotifRef = adminDb.collection("notifications").doc();
        tx.set(workerNotifRef, {
          id: workerNotifRef.id,
          userId: issue.assignedToId,
          issueId,
          title:
            decision === "resolve"
              ? "Cleanup Verified"
              : "Cleanup Proof Rejected",
          message:
            decision === "resolve"
              ? `Your cleanup for "${issue.title}" has been verified.`
              : `Verification rejected for "${issue.title}": ${rejectionReason}`,
          isRead: false,
          createdAt: now,
        });
      }

      if (
        decision === "resolve" &&
        typeof issue.reportedByUid === "string" &&
        issue.reportedByUid.length > 0
      ) {
        const reporterNotifRef = adminDb.collection("notifications").doc();
        tx.set(reporterNotifRef, {
          id: reporterNotifRef.id,
          userId: issue.reportedByUid,
          issueId,
          title: "Issue Resolved",
          message: `Your reported issue "${issue.title}" has been verified and resolved.`,
          isRead: false,
          createdAt: now,
        });
      }

      return { status: 200, targetStatus };
    });

    if (result.status !== 200) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({
      success: true,
      issueId,
      status: result.targetStatus,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Transaction failed.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
