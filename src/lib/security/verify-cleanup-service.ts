import { NextRequest, NextResponse } from "next/server";
import type { AiRecommendation, AiVerificationResult, UserRole } from "@/types/civic";
import type { ServerSessionUser } from "@/lib/auth/server";
import { isCoordinatorAuthorizedForWard } from "@/lib/firestore/validation";
import {
  type ImageLoaderDeps,
  ImageValidationError,
  loadIssueImageAsInlinePart,
} from "@/lib/security/image-loader";
import {
  getRateLimitConfig,
  type RateLimitConfig,
  type RateLimitStore,
  type VerificationOutcome,
} from "@/lib/security/rate-limit";

const VALID_RECOMMENDATIONS: AiRecommendation[] = [
  "Likely Resolved",
  "Needs Human Review",
  "Likely Not Resolved",
];

const ISSUE_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_IMAGE_REF_CHARS = 8 * 1024 * 1024;
const DEFAULT_GEMINI_TIMEOUT_MS = 20000;
const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

export interface IssueRecordForVerification {
  id?: string;
  title?: unknown;
  category?: unknown;
  description?: unknown;
  ward?: unknown;
  assignedToId?: unknown;
  beforePhotoUrl?: unknown;
  afterPhotoUrl?: unknown;
}

export interface UserAuthorizationRecord {
  authorizedWards?: string[];
}

export interface VerifyCleanupDeps {
  verifySameOrigin: (request: NextRequest) => boolean;
  requireApiRole: (
    request: NextRequest,
    allowedRoles: UserRole[]
  ) => Promise<
    | { session: ServerSessionUser; errorResponse?: never }
    | { session?: never; errorResponse: NextResponse }
  >;
  getIssueById: (issueId: string) => Promise<IssueRecordForVerification | null>;
  getUserAuthzById: (uid: string) => Promise<UserAuthorizationRecord | null>;
  rateLimitStore: RateLimitStore;
  getRateLimitConfig?: () => RateLimitConfig;
  imageLoaderDeps?: ImageLoaderDeps;
  geminiApiKey?: string;
  geminiFetch?: typeof fetch;
  geminiTimeoutMs?: number;
  now?: () => number;
  logger?: {
    info: (event: string, meta: Record<string, unknown>) => void;
    warn: (event: string, meta: Record<string, unknown>) => void;
    error: (event: string, meta: Record<string, unknown>) => void;
  };
}

const defaultLogger = {
  info: (event: string, meta: Record<string, unknown>) =>
    console.info(JSON.stringify({ level: "info", event, ...meta })),
  warn: (event: string, meta: Record<string, unknown>) =>
    console.warn(JSON.stringify({ level: "warn", event, ...meta })),
  error: (event: string, meta: Record<string, unknown>) =>
    console.error(JSON.stringify({ level: "error", event, ...meta })),
};

function sanitizePromptText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n\t]+/g, " ").trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

export async function handleVerifyCleanupRequest(
  request: NextRequest,
  deps: VerifyCleanupDeps
): Promise<NextResponse> {
  const logger = deps.logger ?? defaultLogger;

  if (!deps.verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  const authCheck = await deps.requireApiRole(request, ["worker", "coordinator"]);
  if (authCheck.errorResponse) {
    return authCheck.errorResponse;
  }

  const { session } = authCheck;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { success: false, error: "Malformed request payload." },
      { status: 400 }
    );
  }

  const body = rawBody as Record<string, unknown>;
  const issueId = typeof body.issueId === "string" ? body.issueId.trim() : "";
  const beforeImageUrl =
    typeof body.beforeImageUrl === "string" ? body.beforeImageUrl.trim() : "";
  const afterImageUrl =
    typeof body.afterImageUrl === "string" ? body.afterImageUrl.trim() : "";

  if (!issueId || !ISSUE_ID_REGEX.test(issueId)) {
    return NextResponse.json(
      { success: false, error: "Valid issueId is required." },
      { status: 400 }
    );
  }

  if (
    !beforeImageUrl ||
    !afterImageUrl ||
    beforeImageUrl.length > MAX_IMAGE_REF_CHARS ||
    afterImageUrl.length > MAX_IMAGE_REF_CHARS
  ) {
    return NextResponse.json(
      {
        success: false,
        error: "Valid before and after image references are required.",
      },
      { status: 400 }
    );
  }

  const nowMs = deps.now ? deps.now() : Date.now();
  const rateLimitConfig = deps.getRateLimitConfig
    ? deps.getRateLimitConfig()
    : getRateLimitConfig();

  let logId = "";
  try {
    const quota = await deps.rateLimitStore.consumeQuota({
      userId: session.uid,
      userRole: session.role,
      issueId,
      nowMs,
      config: rateLimitConfig,
    });
    logId = quota.logId;

    if (!quota.allowed) {
      logger.warn("ai_verify_rate_limited", {
        uid: session.uid,
        role: session.role,
        issueId,
        retryAfterSeconds: quota.retryAfterSeconds,
      });
      return NextResponse.json(
        {
          success: false,
          error:
            "Too many AI verification requests. Please wait before trying again.",
          retryAfterSeconds: quota.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(quota.retryAfterSeconds),
          },
        }
      );
    }
  } catch (err) {
    logger.error("ai_verify_rate_limit_store_error", {
      uid: session.uid,
      issueId,
      errorName: err instanceof Error ? err.name : "UnknownError",
    });
    return NextResponse.json(
      {
        success: false,
        error: "AI verification service temporarily unavailable.",
      },
      { status: 503 }
    );
  }

  const recordOutcome = async (outcome: VerificationOutcome) => {
    try {
      await deps.rateLimitStore.recordOutcome({
        userId: session.uid,
        logId,
        outcome,
      });
    } catch {
      // Non-fatal: do not leak storage errors to client
    }
  };

  try {
    const issue = await deps.getIssueById(issueId);
    if (!issue) {
      await recordOutcome("not_found");
      return NextResponse.json(
        { success: false, error: "Issue not found." },
        { status: 404 }
      );
    }

    if (session.role === "worker") {
      if (issue.assignedToId !== session.uid) {
        await recordOutcome("forbidden");
        logger.warn("ai_verify_worker_forbidden", {
          uid: session.uid,
          issueId,
        });
        return NextResponse.json(
          {
            success: false,
            error: "Forbidden: you are not assigned to this issue.",
          },
          { status: 403 }
        );
      }
    } else if (session.role === "coordinator") {
      const userAuthz = await deps.getUserAuthzById(session.uid);
      const authorizedWards = Array.isArray(userAuthz?.authorizedWards)
        ? userAuthz.authorizedWards
        : undefined;

      if (
        !isCoordinatorAuthorizedForWard(
          { role: session.role, ward: session.ward, authorizedWards },
          String(issue.ward || "")
        )
      ) {
        await recordOutcome("forbidden");
        logger.warn("ai_verify_coordinator_forbidden", {
          uid: session.uid,
          issueId,
        });
        return NextResponse.json(
          {
            success: false,
            error: "Forbidden: coordinator is not authorized for this ward.",
          },
          { status: 403 }
        );
      }
    }

    const storedBefore =
      typeof issue.beforePhotoUrl === "string"
        ? issue.beforePhotoUrl.trim()
        : "";
    const storedAfter =
      typeof issue.afterPhotoUrl === "string" ? issue.afterPhotoUrl.trim() : "";

    if (!storedBefore || !storedAfter) {
      await recordOutcome("invalid_input");
      return NextResponse.json(
        {
          success: false,
          error:
            "Issue must have both before and after photos before AI verification.",
        },
        { status: 400 }
      );
    }

    if (beforeImageUrl !== storedBefore || afterImageUrl !== storedAfter) {
      await recordOutcome("forbidden");
      logger.warn("ai_verify_image_ownership_mismatch", {
        uid: session.uid,
        role: session.role,
        issueId,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: requested images do not belong to this issue.",
        },
        { status: 403 }
      );
    }

    let beforePart;
    let afterPart;
    try {
      [beforePart, afterPart] = await Promise.all([
        loadIssueImageAsInlinePart(storedBefore, deps.imageLoaderDeps),
        loadIssueImageAsInlinePart(storedAfter, deps.imageLoaderDeps),
      ]);
    } catch (err) {
      if (err instanceof ImageValidationError) {
        await recordOutcome(err.code === "timeout" ? "timeout" : "image_error");
        logger.warn("ai_verify_image_rejected", {
          uid: session.uid,
          issueId,
          code: err.code,
          status: err.status,
        });
        return NextResponse.json(
          { success: false, error: err.message },
          { status: err.status }
        );
      }
      await recordOutcome("image_error");
      return NextResponse.json(
        { success: false, error: "Failed to load issue images." },
        { status: 400 }
      );
    }

    const apiKey = deps.geminiApiKey ?? process.env.GEMINI_API_KEY;
    if (!apiKey) {
      await recordOutcome("server_error");
      logger.error("ai_verify_missing_api_key", {
        uid: session.uid,
        issueId,
      });
      return NextResponse.json(
        {
          success: false,
          error:
            "AI verification is not configured on the server. Manual verification remains available.",
        },
        { status: 503 }
      );
    }

    const issueTitle = sanitizePromptText(
      issue.title,
      "Sanitation Issue",
      200
    );
    const issueCategory = sanitizePromptText(
      issue.category,
      "sanitation issue",
      80
    );
    const issueDescription = sanitizePromptText(issue.description, "N/A", 1000);

    const prompt = `You are a municipal sanitation verification assistant.
Compare the BEFORE cleanup image (first image) and the AFTER cleanup image (second image) for a reported sanitation issue.

Reported Issue:
- Title: ${issueTitle}
- Category: ${issueCategory}
- Description: ${issueDescription}

Analyze both images carefully and return structured JSON comparing the visible sanitation conditions.
Note: Your assessment is advisory only for a human coordinator.
- Set "recommendation" to "Likely Resolved" only if the after image clearly shows the same area with the sanitation problem cleaned up.
- Set "recommendation" to "Likely Not Resolved" if the waste/problem is still clearly present.
- Set "recommendation" to "Needs Human Review" if the images are unclear, taken from different angles, or partially resolved.
- "confidence_score" must be a number from 0 to 100.`;

    const geminiFetch = deps.geminiFetch ?? fetch;
    const geminiTimeoutMs = deps.geminiTimeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

    let geminiResponse: Response;
    try {
      geminiResponse = await geminiFetch(GEMINI_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(geminiTimeoutMs),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }, beforePart, afterPart],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                issue_type_match: { type: "BOOLEAN" },
                before_image_condition: { type: "STRING" },
                after_image_condition: { type: "STRING" },
                visible_improvement: { type: "BOOLEAN" },
                remaining_problem: { type: "STRING" },
                confidence_score: { type: "NUMBER" },
                recommendation: {
                  type: "STRING",
                  enum: [
                    "Likely Resolved",
                    "Needs Human Review",
                    "Likely Not Resolved",
                  ],
                },
              },
              required: [
                "issue_type_match",
                "before_image_condition",
                "after_image_condition",
                "visible_improvement",
                "remaining_problem",
                "confidence_score",
                "recommendation",
              ],
            },
          },
        }),
      });
    } catch (err) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "TimeoutError" || err.name === "AbortError");
      await recordOutcome(isTimeout ? "timeout" : "gemini_error");
      logger.error("ai_verify_gemini_request_failed", {
        uid: session.uid,
        issueId,
        isTimeout,
        errorName: err instanceof Error ? err.name : "UnknownError",
      });
      return NextResponse.json(
        {
          success: false,
          error: isTimeout
            ? "AI verification timed out. Manual verification remains available."
            : "AI verification service unavailable. Manual verification remains available.",
        },
        { status: isTimeout ? 504 : 502 }
      );
    }

    if (!geminiResponse.ok) {
      await recordOutcome("gemini_error");
      logger.error("ai_verify_gemini_http_error", {
        uid: session.uid,
        issueId,
        upstreamStatus: geminiResponse.status,
      });
      return NextResponse.json(
        {
          success: false,
          error:
            "AI verification service returned an error. Manual verification remains available.",
        },
        { status: 502 }
      );
    }

    const data = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    if (!rawText) {
      await recordOutcome("gemini_error");
      logger.warn("ai_verify_gemini_empty_response", {
        uid: session.uid,
        issueId,
      });
      return NextResponse.json(
        {
          success: false,
          error:
            "AI verification returned an empty response. Manual verification remains available.",
        },
        { status: 502 }
      );
    }

    let parsed: Partial<AiVerificationResult>;
    try {
      parsed = JSON.parse(rawText) as Partial<AiVerificationResult>;
    } catch {
      await recordOutcome("gemini_error");
      logger.warn("ai_verify_gemini_invalid_json", {
        uid: session.uid,
        issueId,
      });
      return NextResponse.json(
        {
          success: false,
          error:
            "AI verification returned an invalid response. Manual verification remains available.",
        },
        { status: 502 }
      );
    }

    const recommendation: AiRecommendation = VALID_RECOMMENDATIONS.includes(
      parsed.recommendation as AiRecommendation
    )
      ? (parsed.recommendation as AiRecommendation)
      : "Needs Human Review";

    const rawScore = Number(parsed.confidence_score ?? 50);
    const confidenceScore = Number.isFinite(rawScore)
      ? Math.min(100, Math.max(0, rawScore))
      : 50;

    const result: AiVerificationResult = {
      issue_type_match: Boolean(parsed.issue_type_match),
      before_image_condition:
        typeof parsed.before_image_condition === "string" &&
        parsed.before_image_condition.trim()
          ? parsed.before_image_condition.trim()
          : "Condition not described.",
      after_image_condition:
        typeof parsed.after_image_condition === "string" &&
        parsed.after_image_condition.trim()
          ? parsed.after_image_condition.trim()
          : "Condition not described.",
      visible_improvement: Boolean(parsed.visible_improvement),
      remaining_problem:
        typeof parsed.remaining_problem === "string" &&
        parsed.remaining_problem.trim()
          ? parsed.remaining_problem.trim()
          : "None reported.",
      confidence_score: confidenceScore,
      recommendation,
      analyzed_at: new Date(nowMs).toISOString(),
      model: "gemini-2.5-flash",
    };

    await recordOutcome("success");
    logger.info("ai_verify_success", {
      uid: session.uid,
      role: session.role,
      issueId,
      recommendation: result.recommendation,
    });

    return NextResponse.json({ success: true, result });
  } catch (err) {
    await recordOutcome("server_error");
    logger.error("ai_verify_unexpected_error", {
      uid: session.uid,
      issueId,
      errorName: err instanceof Error ? err.name : "UnknownError",
    });
    return NextResponse.json(
      {
        success: false,
        error: "AI verification failed. Manual verification remains available.",
      },
      { status: 500 }
    );
  }
}
