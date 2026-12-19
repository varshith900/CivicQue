import { NextRequest } from "next/server";
import { requireApiRole, verifySameOrigin } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleUpvoteToggleRequest,
  type UpvoteRateLimitStore,
} from "@/lib/security/upvote-service";

const UPVOTE_RATE_LIMIT_MAX = 20;
const UPVOTE_RATE_LIMIT_WINDOW_MS = 60_000;

function createFirestoreUpvoteRateLimitStore(): UpvoteRateLimitStore {
  return {
    async checkAndConsume(userId: string, nowMs: number) {
      const db = getAdminDb();
      const ref = db.collection("upvoteRateLimits").doc(userId);
      const cutoff = nowMs - UPVOTE_RATE_LIMIT_WINDOW_MS;

      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const existing = snap.exists ? snap.data() : undefined;
        const recent = Array.isArray(existing?.recentTimestamps)
          ? existing.recentTimestamps.filter(
              (ts: unknown): ts is number =>
                typeof ts === "number" && ts > cutoff
            )
          : [];

        if (recent.length >= UPVOTE_RATE_LIMIT_MAX) {
          const oldest = recent[0] ?? nowMs;
          const retryAfterSeconds = Math.ceil(
            Math.max(1000, oldest + UPVOTE_RATE_LIMIT_WINDOW_MS - nowMs) / 1000
          );
          return { allowed: false, retryAfterSeconds };
        }

        tx.set(
          ref,
          {
            userId,
            recentTimestamps: [...recent, nowMs],
            updatedAt: new Date(nowMs).toISOString(),
          },
          { merge: true }
        );
        return { allowed: true, retryAfterSeconds: 0 };
      });
    },
  };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ issueId: string }> }
) {
  const { issueId } = await context.params;
  const adminDb = getAdminDb();

  return handleUpvoteToggleRequest(request, issueId, {
    verifySameOrigin,
    requireApiRole,
    rateLimitStore: createFirestoreUpvoteRateLimitStore(),
    toggleUpvoteTransaction: async (targetIssueId, userId, nowIso) => {
      const issueRef = adminDb.collection("issues").doc(targetIssueId);
      const upvoteRef = issueRef.collection("upvotes").doc(userId);

      return adminDb.runTransaction(async (tx) => {
        const [issueSnap, upvoteSnap] = await Promise.all([
          tx.get(issueRef),
          tx.get(upvoteRef),
        ]);

        if (!issueSnap.exists) {
          return null;
        }

        const issue = issueSnap.data()!;
        const currentTotal =
          typeof issue.upvotes === "number" ? issue.upvotes : 0;
        const currentVerified =
          typeof issue.verifiedUpvotes === "number" ? issue.verifiedUpvotes : 0;
        const legacyUpvotes =
          typeof issue.legacyUpvotes === "number"
            ? issue.legacyUpvotes
            : Math.max(0, currentTotal - currentVerified);

        const hasVoted = upvoteSnap.exists;
        const nextVerified = hasVoted
          ? Math.max(0, currentVerified - 1)
          : currentVerified + 1;
        const nextUpvotes = legacyUpvotes + nextVerified;

        if (hasVoted) {
          tx.delete(upvoteRef);
        } else {
          tx.set(upvoteRef, {
            userId,
            issueId: targetIssueId,
            createdAt: nowIso,
          });
        }

        tx.update(issueRef, {
          upvotes: nextUpvotes,
          verifiedUpvotes: nextVerified,
          legacyUpvotes,
        });

        return {
          upvoted: !hasVoted,
          upvotes: nextUpvotes,
          verifiedUpvotes: nextVerified,
          legacyUpvotes,
        };
      });
    },
  });
}
