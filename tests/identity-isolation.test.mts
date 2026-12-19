import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SanitationIssue } from "@/types/civic";
import {
  filterResidentIssues,
  filterWorkerTasks,
} from "@/lib/auth/identity";

function makeIssue(overrides: Partial<SanitationIssue>): SanitationIssue {
  return {
    id: "ISS-1",
    title: "Test issue",
    description: "Test description",
    category: "overflowing_bin",
    status: "reported",
    priority: "medium",
    ward: "Ward 12 - Green Park",
    address: "123 Main St",
    latitude: 28.61,
    longitude: 77.2,
    reportedBy: "Anonymous",
    upvotes: 1,
    beforePhotoUrl: "data:image/jpeg;base64,/9j/4AAQ",
    slaDeadline: "2026-12-20T10:00:00Z",
    createdAt: "2026-12-19T10:00:00Z",
    updatedAt: "2026-12-19T10:00:00Z",
    activityHistory: [],
    ...overrides,
  };
}

describe("Real user identity isolation", () => {
  const issues: SanitationIssue[] = [
    makeIssue({
      id: "ISS-RES-1",
      reportedById: "resident-uid-1",
      reportedByName: "Asha Verma",
      reportedBy: "Asha Verma",
      assignedToId: "worker-uid-1",
      assignedToName: "Vikram Patel",
      assignedTo: "Vikram Patel",
      status: "assigned",
    }),
    makeIssue({
      id: "ISS-RES-2",
      reportedById: "resident-uid-2",
      reportedByName: "Asha Verma", // Same display name as resident-uid-1
      reportedBy: "Asha Verma",
      assignedToId: "worker-uid-2",
      assignedToName: "Vikram Patel", // Same display name as worker-uid-1
      assignedTo: "Vikram Patel",
      status: "in_progress",
    }),
    makeIssue({
      id: "ISS-LEGACY-UNMAPPED",
      reportedBy: "Priya Nair",
      assignedTo: "Ramesh Kumar",
      identityMigrationStatus: "unmapped_legacy",
    }),
  ];

  it("isolates reports between two different resident accounts even with identical names", () => {
    const r1Reports = filterResidentIssues(issues, "resident-uid-1");
    const r2Reports = filterResidentIssues(issues, "resident-uid-2");

    assert.deepEqual(
      r1Reports.map((i) => i.id),
      ["ISS-RES-1"]
    );
    assert.deepEqual(
      r2Reports.map((i) => i.id),
      ["ISS-RES-2"]
    );
  });

  it("isolates assigned tasks between two different worker accounts even with identical names", () => {
    const w1Tasks = filterWorkerTasks(issues, "worker-uid-1");
    const w2Tasks = filterWorkerTasks(issues, "worker-uid-2");

    assert.deepEqual(
      w1Tasks.map((i) => i.id),
      ["ISS-RES-1"]
    );
    assert.deepEqual(
      w2Tasks.map((i) => i.id),
      ["ISS-RES-2"]
    );
  });

  it("returns no reports or tasks when user is unauthenticated", () => {
    assert.deepEqual(filterResidentIssues(issues, null), []);
    assert.deepEqual(filterResidentIssues(issues, undefined), []);
    assert.deepEqual(filterResidentIssues(issues, ""), []);

    assert.deepEqual(filterWorkerTasks(issues, null), []);
    assert.deepEqual(filterWorkerTasks(issues, undefined), []);
    assert.deepEqual(filterWorkerTasks(issues, ""), []);
  });

  it("preserves exact ownership and assignments across dashboard refresh with persisted UID", () => {
    const persistedResidentUid = "resident-uid-2";
    const persistedWorkerUid = "worker-uid-1";

    // Simulate re-hydration after page refresh
    const refreshedResidentReports = filterResidentIssues(
      [...issues],
      persistedResidentUid
    );
    const refreshedWorkerTasks = filterWorkerTasks(
      [...issues],
      persistedWorkerUid
    );

    assert.deepEqual(
      refreshedResidentReports.map((i) => i.id),
      ["ISS-RES-2"]
    );
    assert.deepEqual(
      refreshedWorkerTasks.map((i) => i.id),
      ["ISS-RES-1"]
    );
  });
});
