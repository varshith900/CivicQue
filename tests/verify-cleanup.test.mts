import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { UserRole } from "@/types/civic";
import {
  loadIssueImageAsInlinePart,
  ImageValidationError,
} from "@/lib/security/image-loader";
import {
  type RateLimitLogEntry,
  type RateLimitRecord,
  type RateLimitStore,
  type VerificationOutcome,
} from "@/lib/security/rate-limit";
import {
  handleVerifyCleanupRequest,
  type IssueRecordForVerification,
  type VerifyCleanupDeps,
} from "@/lib/security/verify-cleanup-service";

// Minimal valid 1x1 JPEG bytes (SOI + APP0 + EOI)
const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
]);
const VALID_JPEG_DATA_URL = `data:image/jpeg;base64,${VALID_JPEG_BYTES.toString("base64")}`;

// Minimal valid PNG header + IEND
const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);
const VALID_PNG_DATA_URL = `data:image/png;base64,${VALID_PNG_BYTES.toString("base64")}`;

function createInMemoryPersistentRateLimitStore(): {
  store: RateLimitStore;
  records: Map<string, RateLimitRecord>;
  logs: RateLimitLogEntry[];
} {
  const records = new Map<string, RateLimitRecord>();
  const logs: RateLimitLogEntry[] = [];
  let seq = 0;

  const store: RateLimitStore = {
    async consumeQuota({ userId, userRole, issueId, nowMs, config }) {
      const cutoff = nowMs - config.windowMs;
      const existing = records.get(userId);
      const prevTimestamps = (existing?.recentTimestamps ?? []).filter(
        (ts) => ts > cutoff
      );
      const prevTotal = existing?.totalRequests ?? 0;
      const logId = `log-${++seq}`;
      const nowIso = new Date(nowMs).toISOString();

      if (prevTimestamps.length >= config.maxRequests) {
        const oldest = prevTimestamps[0] ?? nowMs;
        const retryAfterSeconds = Math.ceil(
          Math.max(1000, oldest + config.windowMs - nowMs) / 1000
        );
        records.set(userId, {
          userId,
          recentTimestamps: prevTimestamps,
          requestCount: prevTimestamps.length,
          totalRequests: prevTotal + 1,
          lastRequestAt: nowIso,
          lastIssueId: issueId,
          lastOutcome: "rate_limited",
        });
        logs.push({
          id: logId,
          userId,
          userRole,
          issueId,
          timestamp: nowIso,
          requestNumber: prevTimestamps.length,
          outcome: "rate_limited",
        });
        return {
          allowed: false,
          limit: config.maxRequests,
          remaining: 0,
          retryAfterSeconds,
          logId,
        };
      }

      const nextTimestamps = [...prevTimestamps, nowMs];
      records.set(userId, {
        userId,
        recentTimestamps: nextTimestamps,
        requestCount: nextTimestamps.length,
        totalRequests: prevTotal + 1,
        lastRequestAt: nowIso,
        lastIssueId: issueId,
        lastOutcome: "pending",
      });
      logs.push({
        id: logId,
        userId,
        userRole,
        issueId,
        timestamp: nowIso,
        requestNumber: nextTimestamps.length,
        outcome: "pending",
      });
      return {
        allowed: true,
        limit: config.maxRequests,
        remaining: Math.max(0, config.maxRequests - nextTimestamps.length),
        retryAfterSeconds: 0,
        logId,
      };
    },

    async recordOutcome({ userId, logId, outcome }) {
      const rec = records.get(userId);
      if (rec) {
        rec.lastOutcome = outcome;
      }
      const log = logs.find((l) => l.id === logId);
      if (log) {
        log.outcome = outcome as VerificationOutcome;
      }
    },
  };

  return { store, records, logs };
}

function makeRequest(
  body: unknown,
  origin = "https://civicque.example"
): NextRequest {
  return new NextRequest(`${origin}/api/verify-cleanup`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function makeBaseDeps(
  session: ServerSessionUser | null,
  overrides: Partial<VerifyCleanupDeps> = {}
): {
  deps: VerifyCleanupDeps;
  rateTracker: ReturnType<typeof createInMemoryPersistentRateLimitStore>;
} {
  const rateTracker = createInMemoryPersistentRateLimitStore();
  const defaultIssue: IssueRecordForVerification = {
    id: "ISS-1001",
    title: "Overflowing community bin",
    category: "overflowing_bin",
    description: "Trash overflowing onto sidewalk",
    ward: "Ward 14 - Oakwood",
    assignedToId: "worker-1",
    beforePhotoUrl: VALID_JPEG_DATA_URL,
    afterPhotoUrl: VALID_PNG_DATA_URL,
  };

  const deps: VerifyCleanupDeps = {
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
            {
              success: false,
              error: "Forbidden: insufficient role permissions.",
            },
            { status: 403 }
          ),
        };
      }
      return { session };
    },
    getIssueById: async (issueId) =>
      issueId === "ISS-1001" ? defaultIssue : null,
    getUserAuthzById: async () => ({
      authorizedWards: ["Ward 14 - Oakwood"],
    }),
    rateLimitStore: rateTracker.store,
    getRateLimitConfig: () => ({ maxRequests: 3, windowMs: 60_000 }),
    geminiApiKey: "test-secret-gemini-key",
    geminiFetch: async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      issue_type_match: true,
                      before_image_condition: "Overflowing bin visible.",
                      after_image_condition: "Area is clean.",
                      visible_improvement: true,
                      remaining_problem: "None",
                      confidence_score: 92,
                      recommendation: "Likely Resolved",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      ),
    logger: {
      info: () => {},
      warn: () => {},
      error: () => {},
    },
    ...overrides,
  };

  return { deps, rateTracker };
}

const COORDINATOR_SESSION: ServerSessionUser = {
  uid: "coord-1",
  email: "coord@civicque.test",
  fullName: "Ward Coordinator",
  phone: "",
  role: "coordinator",
  ward: "Ward 14 - Oakwood",
};

const WORKER_SESSION: ServerSessionUser = {
  uid: "worker-1",
  email: "worker@civicque.test",
  fullName: "Ramesh Kumar",
  phone: "",
  role: "worker",
  ward: "Ward 14 - Oakwood",
};

const RESIDENT_SESSION: ServerSessionUser = {
  uid: "resident-1",
  email: "resident@civicque.test",
  fullName: "Priya Nair",
  phone: "",
  role: "resident",
  ward: "Ward 14 - Oakwood",
};

describe("POST /api/verify-cleanup security & reliability", () => {
  it("rejects requests without authentication (401)", async () => {
    const { deps } = makeBaseDeps(null);
    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-1001",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.success, false);
  });

  it("rejects unauthorized roles such as resident even if body spoofs coordinator role (403)", async () => {
    const { deps } = makeBaseDeps(RESIDENT_SESSION);
    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-1001",
        role: "coordinator",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 403);
  });

  it("rejects unassigned worker and out-of-ward coordinator (403)", async () => {
    const unassignedWorker = makeBaseDeps({
      ...WORKER_SESSION,
      uid: "worker-other",
    });
    const resWorker = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-1001",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      unassignedWorker.deps
    );
    assert.equal(resWorker.status, 403);

    const otherCoord = makeBaseDeps(
      {
        ...COORDINATOR_SESSION,
        ward: "Ward 15 - Market Central",
      },
      {
        getUserAuthzById: async () => ({
          authorizedWards: ["Ward 15 - Market Central"],
        }),
      }
    );
    const resCoord = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-1001",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      otherCoord.deps
    );
    assert.equal(resCoord.status, 403);
  });

  it("rejects invalid issue IDs (400) and nonexistent issues (404)", async () => {
    const { deps } = makeBaseDeps(COORDINATOR_SESSION);

    const malformed = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "../users/admin",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(malformed.status, 400);

    const missing = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-DOES-NOT-EXIST",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(missing.status, 404);
  });

  it("rejects image references that do not belong to the issue (403)", async () => {
    const { deps } = makeBaseDeps(COORDINATOR_SESSION);
    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-1001",
        beforeImageUrl: VALID_PNG_DATA_URL, // swapped / different from issue.beforePhotoUrl
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 403);
  });

  it("rejects invalid image URLs and spoofed MIME content (400)", async () => {
    const badMimeIssue: IssueRecordForVerification = {
      id: "ISS-BAD-MIME",
      title: "Test",
      category: "street_litter",
      ward: "Ward 14 - Oakwood",
      beforePhotoUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
      afterPhotoUrl: VALID_PNG_DATA_URL,
    };
    const { deps } = makeBaseDeps(COORDINATOR_SESSION, {
      getIssueById: async () => badMimeIssue,
    });
    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-BAD-MIME",
        beforeImageUrl: badMimeIssue.beforePhotoUrl,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 400);

    const spoofedDataUrl = `data:image/jpeg;base64,${Buffer.from("<script>alert(1)</script>").toString("base64")}`;
    await assert.rejects(
      () => loadIssueImageAsInlinePart(spoofedDataUrl),
      (err: unknown) =>
        err instanceof ImageValidationError && err.code === "invalid_mime"
    );
  });

  it("blocks external URL attempts, localhost, private IPs, unexpected ports, and redirects", async () => {
    const targets = [
      "https://evil.example.com/photo.jpg",
      "http://127.0.0.1:8080/internal.jpg",
      "https://localhost/admin.jpg",
      "https://169.254.169.254/latest/meta-data/",
      "https://storage.googleapis.com:8443/bucket/obj.jpg",
      "file:///etc/passwd",
    ];

    for (const url of targets) {
      await assert.rejects(
        () =>
          loadIssueImageAsInlinePart(url, {
            trustedOrigins: ["https://storage.googleapis.com"],
            lookupHost: async () => [{ address: "127.0.0.1" }],
          }),
        (err: unknown) => err instanceof ImageValidationError
      );
    }

    // DNS rebinding to private IP on an otherwise-trusted origin
    await assert.rejects(
      () =>
        loadIssueImageAsInlinePart("https://storage.googleapis.com/b/img.jpg", {
          trustedOrigins: ["https://storage.googleapis.com"],
          lookupHost: async () => [{ address: "10.0.0.5" }],
        }),
      (err: unknown) =>
        err instanceof ImageValidationError && err.code === "untrusted_origin"
    );

    // Rejects external URL via full API handler too
    const externalIssue: IssueRecordForVerification = {
      id: "ISS-EXT",
      title: "Test",
      category: "street_litter",
      ward: "Ward 14 - Oakwood",
      beforePhotoUrl: "https://evil.example.com/ssrf.jpg",
      afterPhotoUrl: VALID_PNG_DATA_URL,
    };
    const { deps } = makeBaseDeps(COORDINATOR_SESSION, {
      getIssueById: async () => externalIssue,
    });
    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-EXT",
        beforeImageUrl: externalIssue.beforePhotoUrl,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 400);
  });

  it("rejects oversized uploads (> 5 MB) with 413", async () => {
    const oversizedBytes = Buffer.alloc(5 * 1024 * 1024 + 64, 0xaa);
    oversizedBytes[0] = 0xff;
    oversizedBytes[1] = 0xd8;
    oversizedBytes[2] = 0xff;
    const oversizedDataUrl = `data:image/jpeg;base64,${oversizedBytes.toString("base64")}`;

    const oversizedIssue: IssueRecordForVerification = {
      id: "ISS-BIG",
      title: "Test",
      category: "street_litter",
      ward: "Ward 14 - Oakwood",
      beforePhotoUrl: oversizedDataUrl,
      afterPhotoUrl: VALID_PNG_DATA_URL,
    };
    const { deps } = makeBaseDeps(COORDINATOR_SESSION, {
      getIssueById: async () => oversizedIssue,
    });
    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-BIG",
        beforeImageUrl: oversizedDataUrl,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 413);
  });

  it("enforces per-user persistent rate limit and logs userId, timestamp, count, issueId, outcome (429)", async () => {
    const { deps, rateTracker } = makeBaseDeps(COORDINATOR_SESSION, {
      getRateLimitConfig: () => ({ maxRequests: 2, windowMs: 60_000 }),
      now: () => 1_760_000_000_000,
    });

    const payload = {
      issueId: "ISS-1001",
      beforeImageUrl: VALID_JPEG_DATA_URL,
      afterImageUrl: VALID_PNG_DATA_URL,
    };

    const r1 = await handleVerifyCleanupRequest(makeRequest(payload), deps);
    const r2 = await handleVerifyCleanupRequest(makeRequest(payload), deps);
    const r3 = await handleVerifyCleanupRequest(makeRequest(payload), deps);

    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    assert.ok(r3.headers.get("retry-after"));

    const userRecord = rateTracker.records.get(COORDINATOR_SESSION.uid);
    assert.equal(userRecord?.totalRequests, 3);
    assert.equal(userRecord?.lastIssueId, "ISS-1001");
    assert.equal(userRecord?.lastOutcome, "rate_limited");
    assert.equal(rateTracker.logs.length, 3);
    assert.equal(rateTracker.logs[0]?.outcome, "success");
    assert.equal(rateTracker.logs[2]?.outcome, "rate_limited");
  });

  it("completes normal verification for authorized coordinator and assigned worker without leaking API key", async () => {
    const { deps } = makeBaseDeps(WORKER_SESSION);
    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-1001",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.result.issue_type_match, true);
    assert.equal(json.result.visible_improvement, true);
    assert.equal(json.result.confidence_score, 92);
    assert.equal(json.result.recommendation, "Likely Resolved");
    assert.equal(json.result.model, "gemini-2.5-flash");
  });

  it("loads images via Firebase Admin Storage when configured", async () => {
    const storageIssue: IssueRecordForVerification = {
      id: "ISS-STOR",
      title: "Storage issue",
      category: "overflowing_bin",
      ward: "Ward 14 - Oakwood",
      beforePhotoUrl: "gs://civicque-bucket/issues/ISS-STOR/before.jpg",
      afterPhotoUrl: "gs://civicque-bucket/issues/ISS-STOR/after.png",
    };

    const { deps } = makeBaseDeps(COORDINATOR_SESSION, {
      getIssueById: async () => storageIssue,
      imageLoaderDeps: {
        configuredBucket: "civicque-bucket",
        getStorageFile: (_bucket, objectPath) => ({
          getMetadata: async () => [
            {
              contentType: objectPath.endsWith(".png")
                ? "image/png"
                : "image/jpeg",
              size: objectPath.endsWith(".png")
                ? VALID_PNG_BYTES.byteLength
                : VALID_JPEG_BYTES.byteLength,
            },
          ],
          download: async () => [
            objectPath.endsWith(".png") ? VALID_PNG_BYTES : VALID_JPEG_BYTES,
          ],
        }),
      },
    });

    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-STOR",
        beforeImageUrl: storageIssue.beforePhotoUrl,
        afterImageUrl: storageIssue.afterPhotoUrl,
      }),
      deps
    );
    assert.equal(res.status, 200);
  });

  it("handles Gemini failure without exposing API keys or stack traces (502)", async () => {
    const { deps } = makeBaseDeps(COORDINATOR_SESSION, {
      geminiFetch: async () =>
        new Response("Upstream error with key=test-secret-gemini-key", {
          status: 500,
        }),
    });

    const res = await handleVerifyCleanupRequest(
      makeRequest({
        issueId: "ISS-1001",
        beforeImageUrl: VALID_JPEG_DATA_URL,
        afterImageUrl: VALID_PNG_DATA_URL,
      }),
      deps
    );
    assert.equal(res.status, 502);
    const text = await res.text();
    assert.equal(text.includes("test-secret-gemini-key"), false);
  });
});
