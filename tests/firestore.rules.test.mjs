import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
} from "firebase/firestore";

const PROJECT_ID = "civicque-rules-test";
const WARD_A = "Ward 14 - Oakwood";
const WARD_B = "Ward 15 - Market Central";

const RESIDENT_1 = "resident-1";
const RESIDENT_2 = "resident-2";
const WORKER_1 = "worker-1";
const WORKER_2 = "worker-2";
const COORD_A = "coord-ward-a";
const COORD_B = "coord-ward-b";
const ADMIN_1 = "admin-1";

let testEnv;

function validIssuePayload(overrides = {}) {
  const now = "2026-12-19T12:00:00.000Z";
  return {
    id: "ISS-1001",
    title: "Overflowing bin on Oak Ave",
    description: "Bin has been overflowing for 2 days.",
    category: "overflowing_bin",
    status: "reported",
    priority: "medium",
    ward: WARD_A,
    address: "12 Oak Avenue",
    latitude: 28.6139,
    longitude: 77.209,
    reportedBy: "Priya Nair",
    reportedByUid: RESIDENT_1,
    upvotes: 1,
    beforePhotoUrl: "https://example.com/before.jpg",
    slaDeadline: "2026-12-20T00:00:00.000Z",
    createdAt: now,
    updatedAt: now,
    activityHistory: [
      {
        id: "evt-1",
        timestamp: now,
        actor: "Priya Nair",
        action: "Issue reported",
      },
    ],
    ...overrides,
  };
}

async function seedBaseData() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users", RESIDENT_1), {
      uid: RESIDENT_1,
      email: "resident1@civicque.test",
      fullName: "Priya Nair",
      phone: "+91 90000 00001",
      role: "resident",
      ward: WARD_A,
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
    });
    await setDoc(doc(db, "users", RESIDENT_2), {
      uid: RESIDENT_2,
      email: "resident2@civicque.test",
      fullName: "Arjun Mehta",
      phone: "+91 90000 00002",
      role: "resident",
      ward: WARD_B,
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
    });
    await setDoc(doc(db, "users", WORKER_1), {
      uid: WORKER_1,
      email: "worker1@civicque.test",
      fullName: "Ramesh Kumar",
      phone: "+91 90000 00003",
      role: "worker",
      ward: WARD_A,
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
    });
    await setDoc(doc(db, "users", WORKER_2), {
      uid: WORKER_2,
      email: "worker2@civicque.test",
      fullName: "Anita Sharma",
      phone: "+91 90000 00004",
      role: "worker",
      ward: WARD_B,
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
    });
    await setDoc(doc(db, "users", COORD_A), {
      uid: COORD_A,
      email: "coorda@civicque.test",
      fullName: "Vikram Rao",
      phone: "+91 90000 00005",
      role: "coordinator",
      ward: WARD_A,
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
    });
    await setDoc(doc(db, "users", COORD_B), {
      uid: COORD_B,
      email: "coordb@civicque.test",
      fullName: "Sonia Verma",
      phone: "+91 90000 00006",
      role: "coordinator",
      ward: WARD_B,
      createdAt: "2026-12-19T00:00:00.000Z",
      updatedAt: "2026-12-19T00:00:00.000Z",
    });
    await setDoc(doc(db, "admins", ADMIN_1), {
      uid: ADMIN_1,
      role: "super_admin",
    });
    await setDoc(doc(db, "wards", "ward-14"), {
      id: "ward-14",
      name: WARD_A,
    });
    await setDoc(doc(db, "slaConfigs", "sla-urgent"), {
      id: "sla-urgent",
      priority: "urgent",
      category: null,
      durationHours: 2,
    });
    await setDoc(doc(db, "notifications", "notif-1"), {
      id: "notif-1",
      userId: RESIDENT_1,
      issueId: "ISS-1001",
      title: "Issue Logged",
      message: "Your report was received.",
      isRead: false,
      createdAt: "2026-12-19T12:00:00.000Z",
    });
    await setDoc(doc(db, "auditLogs", "audit-1"), {
      id: "audit-1",
      action: "system_init",
      ward: WARD_A,
      createdAt: "2026-12-19T00:00:00.000Z",
    });
  });
}

describe("CivicQue Firestore Security Rules", () => {
  before(async () => {
    const rules = fs.readFileSync(
      path.resolve(process.cwd(), "firestore.rules"),
      "utf8"
    );
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: "127.0.0.1",
        port: 8080,
      },
    });
  });

  after(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedBaseData();
  });

  describe("1. Unauthenticated access", () => {
    it("denies unauthenticated reads and writes across all collections", async () => {
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(unauthDb, "users", RESIDENT_1)));
      await assertFails(getDocs(collection(unauthDb, "issues")));
      await assertFails(getDoc(doc(unauthDb, "notifications", "notif-1")));
      await assertFails(getDoc(doc(unauthDb, "slaConfigs", "sla-urgent")));
      await assertFails(getDoc(doc(unauthDb, "wards", "ward-14")));
      await assertFails(
        setDoc(doc(unauthDb, "issues", "ISS-UNAUTH"), validIssuePayload())
      );
    });
  });

  describe("2. Users & role escalation prevention", () => {
    it("allows a user to read and update permitted fields on their own profile", async () => {
      const db = testEnv.authenticatedContext(RESIDENT_1).firestore();
      await assertSucceeds(getDoc(doc(db, "users", RESIDENT_1)));
      await assertSucceeds(
        updateDoc(doc(db, "users", RESIDENT_1), {
          fullName: "Priya Nair Updated",
          phone: "+91 98888 77777",
          updatedAt: "2026-12-19T13:00:00.000Z",
        })
      );
    });

    it("prevents self-promotion to coordinator or worker on create or update", async () => {
      const newUid = "new-attacker";
      const db = testEnv.authenticatedContext(newUid).firestore();

      await assertFails(
        setDoc(doc(db, "users", newUid), {
          uid: newUid,
          email: "attacker@civicque.test",
          fullName: "Attacker",
          phone: "",
          role: "coordinator",
          ward: WARD_A,
          createdAt: "2026-12-19T12:00:00.000Z",
          updatedAt: "2026-12-19T12:00:00.000Z",
        })
      );

      await assertFails(
        setDoc(doc(db, "users", newUid), {
          uid: newUid,
          email: "attacker@civicque.test",
          fullName: "Attacker",
          phone: "",
          role: "worker",
          ward: WARD_A,
          createdAt: "2026-12-19T12:00:00.000Z",
          updatedAt: "2026-12-19T12:00:00.000Z",
        })
      );

      const residentDb = testEnv.authenticatedContext(RESIDENT_1).firestore();
      await assertFails(
        updateDoc(doc(residentDb, "users", RESIDENT_1), {
          role: "coordinator",
        })
      );
      await assertFails(
        updateDoc(doc(residentDb, "users", RESIDENT_1), {
          role: "worker",
        })
      );
      await assertFails(
        updateDoc(doc(residentDb, "users", RESIDENT_1), {
          isAdmin: true,
        })
      );
      await assertFails(
        updateDoc(doc(residentDb, "users", RESIDENT_1), {
          authorizedWards: [WARD_A, WARD_B],
        })
      );
    });

    it("prevents modifying or reading another user's profile and prevents coordinator ward tampering", async () => {
      const residentDb = testEnv.authenticatedContext(RESIDENT_1).firestore();
      await assertFails(getDoc(doc(residentDb, "users", RESIDENT_2)));
      await assertFails(
        updateDoc(doc(residentDb, "users", RESIDENT_2), { fullName: "Hacked" })
      );
      await assertFails(deleteDoc(doc(residentDb, "users", RESIDENT_1)));

      // Coordinator cannot change their own ward to bypass ward isolation
      const coordADb = testEnv.authenticatedContext(COORD_A).firestore();
      await assertFails(
        updateDoc(doc(coordADb, "users", COORD_A), { ward: WARD_B })
      );

      // Coordinator can read workers in their ward, not in other wards
      await assertSucceeds(getDoc(doc(coordADb, "users", WORKER_1)));
      await assertFails(getDoc(doc(coordADb, "users", WORKER_2)));
    });
  });

  describe("3. Resident issue permissions & private details", () => {
    it("allows residents to create legitimate reports and read public/own private details", async () => {
      const r1Db = testEnv.authenticatedContext(RESIDENT_1).firestore();
      const r2Db = testEnv.authenticatedContext(RESIDENT_2).firestore();

      await assertSucceeds(
        setDoc(doc(r1Db, "issues", "ISS-1001"), validIssuePayload())
      );

      // Create private details subcollection
      await assertSucceeds(
        setDoc(doc(r1Db, "issues", "ISS-1001", "private", "reporter"), {
          reporterUid: RESIDENT_1,
          contactPhone: "+91 90000 00001",
        })
      );

      // Resident 1 can read own private details; Resident 2 cannot
      await assertSucceeds(
        getDoc(doc(r1Db, "issues", "ISS-1001", "private", "reporter"))
      );
      await assertFails(
        getDoc(doc(r2Db, "issues", "ISS-1001", "private", "reporter"))
      );

      // Resident 2 can read public issue and toggle upvote by +1
      await assertSucceeds(getDoc(doc(r2Db, "issues", "ISS-1001")));
      await assertSucceeds(
        updateDoc(doc(r2Db, "issues", "ISS-1001"), { upvotes: 2 })
      );
    });

    it("denies resident status updates, worker assignment, priority changes, or deletion", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(
          doc(ctx.firestore(), "issues", "ISS-1001"),
          validIssuePayload()
        );
      });

      const r1Db = testEnv.authenticatedContext(RESIDENT_1).firestore();
      await assertFails(
        updateDoc(doc(r1Db, "issues", "ISS-1001"), { status: "assigned" })
      );
      await assertFails(
        updateDoc(doc(r1Db, "issues", "ISS-1001"), { status: "resolved" })
      );
      await assertFails(
        updateDoc(doc(r1Db, "issues", "ISS-1001"), {
          assignedTo: "Ramesh Kumar",
          assignedToId: WORKER_1,
          assignedAt: "2026-12-19T12:10:00.000Z",
          status: "assigned",
        })
      );
      await assertFails(
        updateDoc(doc(r1Db, "issues", "ISS-1001"), { priority: "urgent" })
      );
      await assertFails(deleteDoc(doc(r1Db, "issues", "ISS-1001")));
    });
  });

  describe("4. Worker permissions & self-verification prevention", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(
          doc(ctx.firestore(), "issues", "ISS-2001"),
          validIssuePayload({
            id: "ISS-2001",
            status: "assigned",
            assignedTo: "Ramesh Kumar",
            assignedToId: WORKER_1,
            assignedAt: "2026-12-19T12:10:00.000Z",
          })
        );
      });
    });

    it("allows assigned worker to start work and submit valid completion proof", async () => {
      const w1Db = testEnv.authenticatedContext(WORKER_1).firestore();

      // assigned -> in_progress
      await assertSucceeds(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), {
          status: "in_progress",
          updatedAt: "2026-12-19T12:20:00.000Z",
        })
      );

      // in_progress -> pending_verification with required evidence
      await assertSucceeds(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), {
          status: "pending_verification",
          afterPhotoUrl: "https://example.com/after.jpg",
          completionNote: "Bin emptied and area swept clean.",
          proofSubmittedAt: "2026-12-19T13:00:00.000Z",
          updatedAt: "2026-12-19T13:00:00.000Z",
        })
      );
    });

    it("denies worker self-verification, missing evidence, priority change, and unassigned task updates", async () => {
      const w1Db = testEnv.authenticatedContext(WORKER_1).firestore();
      const w2Db = testEnv.authenticatedContext(WORKER_2).firestore();

      // Unassigned worker cannot update
      await assertFails(
        updateDoc(doc(w2Db, "issues", "ISS-2001"), {
          status: "in_progress",
          updatedAt: "2026-12-19T12:20:00.000Z",
        })
      );

      // Worker cannot modify priority or reassignment
      await assertFails(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), { priority: "urgent" })
      );
      await assertFails(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), { assignedToId: WORKER_2 })
      );

      // Move to in_progress
      await assertSucceeds(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), {
          status: "in_progress",
          updatedAt: "2026-12-19T12:20:00.000Z",
        })
      );

      // Missing afterPhotoUrl / completionNote denied
      await assertFails(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), {
          status: "pending_verification",
          afterPhotoUrl: "",
          completionNote: "Done",
          proofSubmittedAt: "2026-12-19T13:00:00.000Z",
          updatedAt: "2026-12-19T13:00:00.000Z",
        })
      );
      await assertFails(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), {
          status: "pending_verification",
          afterPhotoUrl: "https://example.com/after.jpg",
          completionNote: "",
          proofSubmittedAt: "2026-12-19T13:00:00.000Z",
          updatedAt: "2026-12-19T13:00:00.000Z",
        })
      );

      // Valid submission
      await assertSucceeds(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), {
          status: "pending_verification",
          afterPhotoUrl: "https://example.com/after.jpg",
          completionNote: "Cleaned.",
          proofSubmittedAt: "2026-12-19T13:00:00.000Z",
          updatedAt: "2026-12-19T13:00:00.000Z",
        })
      );

      // Worker CANNOT self-verify (pending_verification -> resolved)
      await assertFails(
        updateDoc(doc(w1Db, "issues", "ISS-2001"), {
          status: "resolved",
          closedAt: "2026-12-19T13:10:00.000Z",
          updatedAt: "2026-12-19T13:10:00.000Z",
        })
      );
    });
  });

  describe("5. Coordinator permissions, cross-ward isolation & transition rules", () => {
    it("enforces full lifecycle and blocks skipping from reported to resolved", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(
          doc(ctx.firestore(), "issues", "ISS-3001"),
          validIssuePayload({ id: "ISS-3001", ward: WARD_A })
        );
      });

      const coordADb = testEnv.authenticatedContext(COORD_A).firestore();
      const w1Db = testEnv.authenticatedContext(WORKER_1).firestore();

      // Cannot jump reported -> resolved
      await assertFails(
        updateDoc(doc(coordADb, "issues", "ISS-3001"), {
          status: "resolved",
          closedAt: "2026-12-19T12:15:00.000Z",
          updatedAt: "2026-12-19T12:15:00.000Z",
        })
      );

      // reported -> assigned
      await assertSucceeds(
        updateDoc(doc(coordADb, "issues", "ISS-3001"), {
          status: "assigned",
          assignedTo: "Ramesh Kumar",
          assignedToId: WORKER_1,
          assignedAt: "2026-12-19T12:15:00.000Z",
          updatedAt: "2026-12-19T12:15:00.000Z",
        })
      );

      // assigned -> in_progress (worker)
      await assertSucceeds(
        updateDoc(doc(w1Db, "issues", "ISS-3001"), {
          status: "in_progress",
          updatedAt: "2026-12-19T12:30:00.000Z",
        })
      );

      // in_progress -> pending_verification (worker)
      await assertSucceeds(
        updateDoc(doc(w1Db, "issues", "ISS-3001"), {
          status: "pending_verification",
          afterPhotoUrl: "https://example.com/after.jpg",
          completionNote: "Area cleared and disinfected.",
          proofSubmittedAt: "2026-12-19T13:00:00.000Z",
          updatedAt: "2026-12-19T13:00:00.000Z",
        })
      );

      // pending_verification -> resolved (coordinator in Ward A)
      await assertSucceeds(
        updateDoc(doc(coordADb, "issues", "ISS-3001"), {
          status: "resolved",
          closedAt: "2026-12-19T13:15:00.000Z",
          updatedAt: "2026-12-19T13:15:00.000Z",
        })
      );
    });

    it("blocks cross-ward coordinator access and blocks resolving without completion evidence", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(
          doc(db, "issues", "ISS-WARD-A"),
          validIssuePayload({
            id: "ISS-WARD-A",
            ward: WARD_A,
            status: "pending_verification",
            assignedTo: "Ramesh Kumar",
            assignedToId: WORKER_1,
            assignedAt: "2026-12-19T12:10:00.000Z",
            afterPhotoUrl: "https://example.com/after.jpg",
            completionNote: "Done.",
            proofSubmittedAt: "2026-12-19T13:00:00.000Z",
          })
        );
        await setDoc(
          doc(db, "issues", "ISS-WARD-A", "private", "reporter"),
          { reporterUid: RESIDENT_1, phone: "12345" }
        );
        await setDoc(
          doc(db, "issues", "ISS-MISSING-PROOF"),
          validIssuePayload({
            id: "ISS-MISSING-PROOF",
            ward: WARD_A,
            status: "pending_verification",
            assignedTo: "Ramesh Kumar",
            assignedToId: WORKER_1,
            assignedAt: "2026-12-19T12:10:00.000Z",
          })
        );
      });

      const coordBDb = testEnv.authenticatedContext(COORD_B).firestore();
      const coordADb = testEnv.authenticatedContext(COORD_A).firestore();

      // Cross-ward coordinator B cannot resolve Ward A issue or read its private details
      await assertFails(
        updateDoc(doc(coordBDb, "issues", "ISS-WARD-A"), {
          status: "resolved",
          closedAt: "2026-12-19T13:15:00.000Z",
          updatedAt: "2026-12-19T13:15:00.000Z",
        })
      );
      await assertFails(
        getDoc(doc(coordBDb, "issues", "ISS-WARD-A", "private", "reporter"))
      );

      // Coordinator A cannot resolve issue missing afterPhotoUrl / completionNote
      await assertFails(
        updateDoc(doc(coordADb, "issues", "ISS-MISSING-PROOF"), {
          status: "resolved",
          closedAt: "2026-12-19T13:15:00.000Z",
          updatedAt: "2026-12-19T13:15:00.000Z",
        })
      );

      // Coordinator A cannot delete issues
      await assertFails(deleteDoc(doc(coordADb, "issues", "ISS-WARD-A")));
    });
  });

  describe("6. Notifications, SLA Configs & Administrative collections", () => {
    it("protects notifications from spoofing, cross-user access, and deletion", async () => {
      const r1Db = testEnv.authenticatedContext(RESIDENT_1).firestore();
      const r2Db = testEnv.authenticatedContext(RESIDENT_2).firestore();

      await assertSucceeds(getDoc(doc(r1Db, "notifications", "notif-1")));
      await assertFails(getDoc(doc(r2Db, "notifications", "notif-1")));

      await assertSucceeds(
        updateDoc(doc(r1Db, "notifications", "notif-1"), { isRead: true })
      );
      await assertFails(
        updateDoc(doc(r1Db, "notifications", "notif-1"), {
          title: "Tampered",
          isRead: true,
        })
      );
      await assertFails(
        setDoc(doc(r1Db, "notifications", "notif-spoof"), {
          id: "notif-spoof",
          userId: RESIDENT_2,
          title: "Fake",
          message: "Fake",
          isRead: false,
          createdAt: "2026-12-19T12:00:00.000Z",
        })
      );
      await assertFails(deleteDoc(doc(r1Db, "notifications", "notif-1")));
    });

    it("restricts SLA config writes to coordinators and blocks client writes to admin collections", async () => {
      const r1Db = testEnv.authenticatedContext(RESIDENT_1).firestore();
      const coordADb = testEnv.authenticatedContext(COORD_A).firestore();

      await assertSucceeds(getDoc(doc(r1Db, "slaConfigs", "sla-urgent")));
      await assertFails(
        updateDoc(doc(r1Db, "slaConfigs", "sla-urgent"), { durationHours: 99 })
      );
      await assertSucceeds(
        updateDoc(doc(coordADb, "slaConfigs", "sla-urgent"), {
          durationHours: 3,
        })
      );
      await assertFails(deleteDoc(doc(coordADb, "slaConfigs", "sla-urgent")));

      // Admin / reference collections
      await assertSucceeds(getDoc(doc(r1Db, "wards", "ward-14")));
      await assertFails(
        setDoc(doc(coordADb, "wards", "ward-99"), { name: "Fake Ward" })
      );
      await assertFails(getDoc(doc(r1Db, "auditLogs", "audit-1")));
      await assertSucceeds(getDoc(doc(coordADb, "auditLogs", "audit-1")));
      await assertFails(
        setDoc(doc(coordADb, "auditLogs", "audit-2"), { action: "spoof" })
      );
      await assertFails(
        setDoc(doc(r1Db, "admins", RESIDENT_1), { role: "super_admin" })
      );
      await assertFails(getDoc(doc(r1Db, "unknownCollection", "doc-1")));
    });
  });
});
