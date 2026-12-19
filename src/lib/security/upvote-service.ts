import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { UserRole } from "@/types/civic";

const ISSUE_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

export interface UpvoteToggleResult {
  upvoted: boolean;
  upvotes: number;
  verifiedUpvotes: number;
  legacyUpvotes: number;
}

export interface UpvoteRateLimitStore {
  checkAndConsume(userId: string, nowMs: number): Promise<{
    allowed: boolean;
    retryAfterSeconds: number;
  }>;
}

export interface UpvoteServiceDeps {
  verifySameOrigin: (request: NextRequest) => boolean;
  requireApiRole: (
    request: NextRequest,
    allowedRoles: UserRole[]
  ) => Promise<
    | { session: ServerSessionUser; errorResponse?: never }
    | { session?: never; errorResponse: NextResponse }
  >;
  rateLimitStore: UpvoteRateLimitStore;
  toggleUpvoteTransaction: (
    issueId: string,
    userId: string,
    nowIso: string
  ) => Promise<UpvoteToggleResult | null>;
  now?: () => number;
}

export async function handleUpvoteToggleRequest(
  request: NextRequest,
  issueId: string,
  deps: UpvoteServiceDeps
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

  const trimmedIssueId = typeof issueId === "string" ? issueId.trim() : "";
  if (!trimmedIssueId || !ISSUE_ID_REGEX.test(trimmedIssueId)) {
    return NextResponse.json(
      { success: false, error: "Invalid issueId." },
      { status: 400 }
    );
  }

  const { session } = authCheck;
  const nowMs = deps.now ? deps.now() : Date.now();

  try {
    const quota = await deps.rateLimitStore.checkAndConsume(session.uid, nowMs);
    if (!quota.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many vote requests. Please slow down.",
          retryAfterSeconds: quota.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(quota.retryAfterSeconds) },
        }
      );
    }

    const result = await deps.toggleUpvoteTransaction(
      trimmedIssueId,
      session.uid,
      new Date(nowMs).toISOString()
    );

    if (!result) {
      return NextResponse.json(
        { success: false, error: "Issue not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      issueId: trimmedIssueId,
      ...result,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to update vote. Please try again." },
      { status: 500 }
    );
  }
}
