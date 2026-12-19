import { getAdminDb } from "@/lib/firebase/admin";

export type VerificationOutcome =
  | "pending"
  | "success"
  | "rate_limited"
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "image_error"
  | "gemini_error"
  | "timeout"
  | "server_error";

export interface RateLimitRecord {
  userId: string;
  recentTimestamps: number[];
  requestCount: number;
  totalRequests: number;
  lastRequestAt: string;
  lastIssueId: string;
  lastOutcome: VerificationOutcome;
}

export interface RateLimitLogEntry {
  id: string;
  userId: string;
  userRole: string;
  issueId: string;
  timestamp: string;
  requestNumber: number;
  outcome: VerificationOutcome;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  logId: string;
}

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitStore {
  consumeQuota(params: {
    userId: string;
    userRole: string;
    issueId: string;
    nowMs: number;
    config: RateLimitConfig;
  }): Promise<RateLimitCheckResult>;
  recordOutcome(params: {
    userId: string;
    logId: string;
    outcome: VerificationOutcome;
  }): Promise<void>;
}

export function getRateLimitConfig(): RateLimitConfig {
  const envMax = Number(process.env.AI_VERIFY_RATE_LIMIT_MAX);
  const envWindow = Number(process.env.AI_VERIFY_RATE_LIMIT_WINDOW_MS);

  return {
    maxRequests:
      Number.isFinite(envMax) && envMax > 0 ? Math.floor(envMax) : 5,
    windowMs:
      Number.isFinite(envWindow) && envWindow >= 1000
        ? Math.floor(envWindow)
        : 10 * 60 * 1000,
  };
}

export function createFirestoreRateLimitStore(): RateLimitStore {
  return {
    async consumeQuota({ userId, userRole, issueId, nowMs, config }) {
      const db = getAdminDb();
      const limitRef = db.collection("aiVerificationRateLimits").doc(userId);
      const logRef = db.collection("aiVerificationLogs").doc();
      const nowIso = new Date(nowMs).toISOString();
      const cutoff = nowMs - config.windowMs;

      return db.runTransaction(async (tx) => {
        const snap = await tx.get(limitRef);
        const existing = snap.exists
          ? (snap.data() as Partial<RateLimitRecord>)
          : undefined;

        const prevTimestamps = Array.isArray(existing?.recentTimestamps)
          ? existing.recentTimestamps.filter(
              (ts): ts is number => typeof ts === "number" && ts > cutoff
            )
          : [];

        const prevTotal =
          typeof existing?.totalRequests === "number"
            ? existing.totalRequests
            : 0;

        if (prevTimestamps.length >= config.maxRequests) {
          const oldestInWindow = prevTimestamps[0] ?? nowMs;
          const retryAfterMs = Math.max(
            1000,
            oldestInWindow + config.windowMs - nowMs
          );
          const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);

          const nextRecord: RateLimitRecord = {
            userId,
            recentTimestamps: prevTimestamps,
            requestCount: prevTimestamps.length,
            totalRequests: prevTotal + 1,
            lastRequestAt: nowIso,
            lastIssueId: issueId,
            lastOutcome: "rate_limited",
          };
          tx.set(limitRef, nextRecord, { merge: true });

          const logEntry: RateLimitLogEntry = {
            id: logRef.id,
            userId,
            userRole,
            issueId,
            timestamp: nowIso,
            requestNumber: prevTimestamps.length,
            outcome: "rate_limited",
          };
          tx.set(logRef, logEntry);

          return {
            allowed: false,
            limit: config.maxRequests,
            remaining: 0,
            retryAfterSeconds,
            logId: logRef.id,
          };
        }

        const nextTimestamps = [...prevTimestamps, nowMs];
        const nextRecord: RateLimitRecord = {
          userId,
          recentTimestamps: nextTimestamps,
          requestCount: nextTimestamps.length,
          totalRequests: prevTotal + 1,
          lastRequestAt: nowIso,
          lastIssueId: issueId,
          lastOutcome: "pending",
        };
        tx.set(limitRef, nextRecord, { merge: true });

        const logEntry: RateLimitLogEntry = {
          id: logRef.id,
          userId,
          userRole,
          issueId,
          timestamp: nowIso,
          requestNumber: nextTimestamps.length,
          outcome: "pending",
        };
        tx.set(logRef, logEntry);

        return {
          allowed: true,
          limit: config.maxRequests,
          remaining: Math.max(0, config.maxRequests - nextTimestamps.length),
          retryAfterSeconds: 0,
          logId: logRef.id,
        };
      });
    },

    async recordOutcome({ userId, logId, outcome }) {
      const db = getAdminDb();
      const batch = db.batch();
      batch.set(
        db.collection("aiVerificationRateLimits").doc(userId),
        { lastOutcome: outcome },
        { merge: true }
      );
      if (logId) {
        batch.set(
          db.collection("aiVerificationLogs").doc(logId),
          { outcome },
          { merge: true }
        );
      }
      await batch.commit();
    },
  };
}
