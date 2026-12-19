import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeWorkerDashboardMetrics,
  detectTaskConflict,
} from "@/lib/worker/operations";
import type { SanitationIssue } from "@/types/civic";

const BASE_NOW = new Date("2026-12-20T12:00:00.000Z").getTime();

const SAMPLE_TASKS: SanitationIssue[] = [
  {
    id: "T-1",
    title: "Overflowing bin",
    description: "Bin full",
    category: "overflowing_bin",
    status: "assigned",
    priority: "urgent",
    ward: "Ward 1",
    address: "Main St",
    latitude: 17.4,
    longitude: 78.4,
    reportedBy: "Resident",
    assignedToId: "w1",
    upvotes: 2,
    beforePhotoUrl: "",
    slaDeadline: "2026-12-20T16:00:00.000Z",
    createdAt: "2026-12-20T06:00:00.000Z",
    updatedAt: "2026-12-20T06:00:00.000Z",
    activityHistory: [],
  },
  {
    id: "T-2",
    title: "Street litter",
    description: "Litter",
    category: "street_litter",
    status: "resolved",
    priority: "medium",
    ward: "Ward 1",
    address: "2nd Ave",
    latitude: 17.41,
    longitude: 78.41,
    reportedBy: "Resident",
    assignedToId: "w1",
    assignedAt: "2026-12-20T08:00:00.000Z",
    upvotes: 1,
    beforePhotoUrl: "",
    slaDeadline: "2026-12-20T18:00:00.000Z",
    createdAt: "2026-12-20T07:00:00.000Z",
    updatedAt: "2026-12-20T10:00:00.000Z",
    closedAt: "2026-12-20T10:00:00.000Z",
    activityHistory: [],
  },
];

describe("Field worker operations", () => {
  it("computes worker dashboard metrics from actual tasks", () => {
    const m = computeWorkerDashboardMetrics(SAMPLE_TASKS, BASE_NOW);
    assert.equal(m.totalAssigned, 2);
    assert.equal(m.assignedCount, 1);
    assert.equal(m.urgentCount, 1);
    assert.equal(m.completedCount, 1);
    assert.equal(m.completedTodayCount, 1);
    assert.equal(m.avgCompletionHours, 2);
  });

  it("detects server-side conflicts when task is updated or resolved", () => {
    assert.equal(
      detectTaskConflict("2026-12-20T05:00:00.000Z", SAMPLE_TASKS[0]),
      true
    );
    assert.equal(
      detectTaskConflict("2026-12-20T06:00:00.000Z", SAMPLE_TASKS[0]),
      false
    );
    assert.equal(
      detectTaskConflict("2026-12-20T10:00:00.000Z", SAMPLE_TASKS[1]),
      true
    );
  });
});
