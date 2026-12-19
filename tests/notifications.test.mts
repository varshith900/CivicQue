import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { AppNotification, UserRole } from "@/types/civic";
import {
  handleEmitNotificationRequest,
  type IssueForNotification,
  type NotificationEmitDeps,
} from "@/lib/security/notification-service";

const RESIDENT_1: ServerSessionUser = {
  uid: "resident-1",
  email: "r1@civicque.test",
  fullName: "Resident One",
  phone: "",
  role: "resident",
  ward: "Ward 14 - Oakwood",
};

const WORKER_1: ServerSessionUser = {
  uid: "worker-1",
  email: "w1@civicque.test",
  fullName: "Worker One",
  phone: "",
  role: "worker",
  ward: "Ward 14 - Oakwood",
};

const COORD_1: ServerSessionUser = {
  uid: "coord-1",
  email: "c1@civicque.test",
  fullName: "Coordinator One",
  phone: "",
  role: "coordinator",
  ward: "Ward 14 - Oakwood",
};

function makeDeps(
  session: ServerSessionUser | null,
  store = new Map<string, AppNotification>(),
  issueOverride?: Partial<IssueForNotification>
): NotificationEmitDeps {
  const issue: IssueForNotification = {
    id: "ISS-1001",
    title: "Overflowing bin",
    ward: "Ward 14 - Oakwood",
    status: "assigned",
    priority: "high",
    reportedById: "resident-1",
    assignedToId: "worker-1",
    ...issueOverride,
  };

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
    getIssueById: async (id) => (id === "ISS-1001" ? issue : null),
    getUserAuthzById: async () => ({
      authorizedWards: ["Ward 14 - Oakwood"],
    }),
    getCoordinatorsForWard: async () => ["coord-1"],
    writeNotificationsIdempotent: async (list) => {
      let created = 0;
      let deduplicated = 0;
      for (const n of list) {
        if (store.has(n.id)) {
          deduplicated++;
        } else {
          store.set(n.id, n);
          created++;
        }
      }
      return { created, deduplicated };
    },
  };
}

function makeReq(body: unknown): NextRequest {
  return new NextRequest("https://civicque.example/api/notifications/emit", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://civicque.example",
    },
    body: JSON.stringify(body),
  });
}

describe("Notification event system", () => {
  it("notifies ward coordinator on issue submission and deduplicates retries", async () => {
    const store = new Map<string, AppNotification>();
    const deps = makeDeps(RESIDENT_1, store);

    const r1 = await handleEmitNotificationRequest(
      makeReq({
        eventType: "issue_submitted",
        issueId: "ISS-1001",
        dedupeKey: "t1",
      }),
      deps
    );
    assert.equal(r1.status, 200);
    assert.equal((await r1.json()).created, 1);

    // Retry with same dedupeKey -> deduplicated
    const r2 = await handleEmitNotificationRequest(
      makeReq({
        eventType: "issue_submitted",
        issueId: "ISS-1001",
        dedupeKey: "t1",
      }),
      deps
    );
    assert.equal(r2.status, 200);
    const b2 = await r2.json();
    assert.equal(b2.created, 0);
    assert.equal(b2.deduplicated, 1);
    assert.equal(store.size, 1);
  });

  it("notifies assigned worker on assignment and resident on status/priority change", async () => {
    const store = new Map<string, AppNotification>();
    const deps = makeDeps(COORD_1, store);

    const rAssign = await handleEmitNotificationRequest(
      makeReq({
        eventType: "worker_assigned",
        issueId: "ISS-1001",
        dedupeKey: "assign-1",
      }),
      deps
    );
    assert.equal(rAssign.status, 200);
    assert.equal(
      Array.from(store.values()).some((n) => n.userId === "worker-1"),
      true
    );

    const rStatus = await handleEmitNotificationRequest(
      makeReq({
        eventType: "issue_status_or_priority_changed",
        issueId: "ISS-1001",
        dedupeKey: "status-1",
      }),
      deps
    );
    assert.equal(rStatus.status, 200);
    assert.equal(
      Array.from(store.values()).some((n) => n.userId === "resident-1"),
      true
    );
  });

  it("notifies coordinator on worker completion proof and blocks unauthorized actors (403/401)", async () => {
    const store = new Map<string, AppNotification>();

    const rProof = await handleEmitNotificationRequest(
      makeReq({
        eventType: "completion_proof_submitted",
        issueId: "ISS-1001",
        dedupeKey: "proof-1",
      }),
      makeDeps(WORKER_1, store)
    );
    assert.equal(rProof.status, 200);
    assert.equal(
      Array.from(store.values()).some((n) => n.userId === "coord-1"),
      true
    );

    // Resident cannot emit worker_assigned (403)
    const rForbid = await handleEmitNotificationRequest(
      makeReq({
        eventType: "worker_assigned",
        issueId: "ISS-1001",
        dedupeKey: "bad",
      }),
      makeDeps(RESIDENT_1, store)
    );
    assert.equal(rForbid.status, 403);

    // Unauthenticated -> 401
    const rUnauth = await handleEmitNotificationRequest(
      makeReq({
        eventType: "issue_submitted",
        issueId: "ISS-1001",
        dedupeKey: "bad",
      }),
      makeDeps(null, store)
    );
    assert.equal(rUnauth.status, 401);
  });
});
