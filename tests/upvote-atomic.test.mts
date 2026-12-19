import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { UserRole } from "@/types/civic";
import {
  handleUpvoteToggleRequest,
  type UpvoteServiceDeps,
} from "@/lib/security/upvote-service";

interface InMemoryIssue {
  upvotes: number;
  legacyUpvotes: number;
  verifiedUpvotes: number;
  voters: Set<string>;
}

function createInMemoryUpvoteEnv(initialLegacy = 5) {
  const issues = new Map<string, InMemoryIssue>([
    [
      "ISS-1001",
      {
        upvotes: initialLegacy,
        legacyUpvotes: initialLegacy,
        verifiedUpvotes: 0,
        voters: new Set<string>(),
      },
    ],
  ]);

  const rateCounts = new Map<string, number>();

  function depsFor(session: ServerSessionUser | null, maxRate = 20): UpvoteServiceDeps {
    return {
      verifySameOrigin: () => true,
      requireApiRole: async (_req, allowedRoles: UserRole[]) => {
        if (!session) {
          return {
            errorResponse: NextResponse.json(
              { success: false, error: "Authentication required." },
              { status: 401 }
            ),
          };
        }
        if (!allowedRoles.includes(session.role)) {
          return {
            errorResponse: NextResponse.json(
              { success: false, error: "Forbidden." },
              { status: 403 }
            ),
          };
        }
        return { session };
      },
      rateLimitStore: {
        async checkAndConsume(userId: string) {
          const count = (rateCounts.get(userId) ?? 0) + 1;
          rateCounts.set(userId, count);
          if (count > maxRate) {
            return { allowed: false, retryAfterSeconds: 60 };
          }
          return { allowed: true, retryAfterSeconds: 0 };
        },
      },
      toggleUpvoteTransaction: async (issueId: string, userId: string) => {
        const issue = issues.get(issueId);
        if (!issue) return null;

        const hasVoted = issue.voters.has(userId);
        if (hasVoted) {
          issue.voters.delete(userId);
        } else {
          issue.voters.add(userId);
        }
        issue.verifiedUpvotes = issue.voters.size;
        issue.upvotes = issue.legacyUpvotes + issue.verifiedUpvotes;

        return {
          upvoted: !hasVoted,
          upvotes: issue.upvotes,
          verifiedUpvotes: issue.verifiedUpvotes,
          legacyUpvotes: issue.legacyUpvotes,
        };
      },
    };
  }

  return { issues, depsFor };
}

function makeUpvoteRequest(issueId: string): NextRequest {
  return new NextRequest(`https://civicque.example/api/issues/${issueId}/upvote`, {
    method: "POST",
    headers: { origin: "https://civicque.example" },
  });
}

const RESIDENT_1: ServerSessionUser = {
  uid: "resident-1",
  email: "r1@civicque.test",
  fullName: "Resident One",
  phone: "",
  role: "resident",
  ward: "Ward 14 - Oakwood",
};

const RESIDENT_2: ServerSessionUser = {
  uid: "resident-2",
  email: "r2@civicque.test",
  fullName: "Resident Two",
  phone: "",
  role: "resident",
  ward: "Ward 14 - Oakwood",
};

describe("Atomic community upvoting", () => {
  it("rejects unauthenticated voting (401)", async () => {
    const { depsFor } = createInMemoryUpvoteEnv(5);
    const res = await handleUpvoteToggleRequest(
      makeUpvoteRequest("ISS-1001"),
      "ISS-1001",
      depsFor(null)
    );
    assert.equal(res.status, 401);
  });

  it("supports repeated voting (toggle on/off), vote removal, and preserves legacy count", async () => {
    const { issues, depsFor } = createInMemoryUpvoteEnv(5);

    // First vote -> 6
    const r1 = await handleUpvoteToggleRequest(
      makeUpvoteRequest("ISS-1001"),
      "ISS-1001",
      depsFor(RESIDENT_1)
    );
    assert.equal(r1.status, 200);
    const b1 = await r1.json();
    assert.equal(b1.upvoted, true);
    assert.equal(b1.upvotes, 6);
    assert.equal(b1.verifiedUpvotes, 1);
    assert.equal(b1.legacyUpvotes, 5);

    // Second vote by same user removes their vote -> 5
    const r2 = await handleUpvoteToggleRequest(
      makeUpvoteRequest("ISS-1001"),
      "ISS-1001",
      depsFor(RESIDENT_1)
    );
    assert.equal(r2.status, 200);
    const b2 = await r2.json();
    assert.equal(b2.upvoted, false);
    assert.equal(b2.upvotes, 5);
    assert.equal(issues.get("ISS-1001")?.voters.has("resident-1"), false);
  });

  it("handles multiple accounts and concurrent voting with exact count consistency", async () => {
    const { issues, depsFor } = createInMemoryUpvoteEnv(3);

    const [res1, res2] = await Promise.all([
      handleUpvoteToggleRequest(
        makeUpvoteRequest("ISS-1001"),
        "ISS-1001",
        depsFor(RESIDENT_1)
      ),
      handleUpvoteToggleRequest(
        makeUpvoteRequest("ISS-1001"),
        "ISS-1001",
        depsFor(RESIDENT_2)
      ),
    ]);

    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);

    const issue = issues.get("ISS-1001")!;
    assert.equal(issue.verifiedUpvotes, 2);
    assert.equal(issue.upvotes, 5);
    assert.equal(issue.voters.has("resident-1"), true);
    assert.equal(issue.voters.has("resident-2"), true);
  });

  it("enforces rate limiting (429) on excessive voting", async () => {
    const { depsFor } = createInMemoryUpvoteEnv(0);
    const deps = depsFor(RESIDENT_1, 2);

    assert.equal(
      (await handleUpvoteToggleRequest(makeUpvoteRequest("ISS-1001"), "ISS-1001", deps)).status,
      200
    );
    assert.equal(
      (await handleUpvoteToggleRequest(makeUpvoteRequest("ISS-1001"), "ISS-1001", deps)).status,
      200
    );
    const limited = await handleUpvoteToggleRequest(
      makeUpvoteRequest("ISS-1001"),
      "ISS-1001",
      deps
    );
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get("retry-after"));
  });
});
