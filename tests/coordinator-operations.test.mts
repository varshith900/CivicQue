import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeOperationsMetrics,
  computeWardIntelligence,
  computeWorkerMetrics,
  getSlaStatus,
  recommendWorkersForIssue,
} from "@/lib/coordinator/operations";
import type { FieldWorker, SanitationIssue } from "@/types/civic";

const BASE_NOW = new Date("2026-12-20T12:00:00.000Z").getTime();

const SAMPLE_WORKERS: FieldWorker[] = [
  { id: "w1", name: "Asha Rao", ward: "Ward 1", activeTasks: 0 },
  { id: "w2", name: "Ravi Kumar", ward: "Ward 2", activeTasks: 2 },
];

const SAMPLE_ISSUES: SanitationIssue[] = [
  {
    id: "ISS-1",
    title: "Overflowing bin",
    description: "Bin full",
    category: "overflowing_bin",
    status: "reported",
    priority: "high",
    ward: "Ward 1",
    address: "Main St",
    latitude: 17.4,
    longitude: 78.4,
    reportedBy: "Resident",
    upvotes: 3,
    beforePhotoUrl: "",
    slaDeadline: "2026-12-20T10:00:00.000Z", // 2h overdue
    createdAt: "2026-12-20T04:00:00.000Z",
    updatedAt: "2026-12-20T04:00:00.000Z",
    activityHistory: [],
  },
  {
    id: "ISS-2",
    title: "Street litter",
    description: "Litter on road",
    category: "street_litter",
    status: "resolved",
    priority: "medium",
    ward: "Ward 1",
    address: "2nd Ave",
    latitude: 17.41,
    longitude: 78.41,
    reportedBy: "Resident",
    assignedTo: "Asha Rao",
    assignedToId: "w1",
    upvotes: 1,
    beforePhotoUrl: "",
    slaDeadline: "2026-12-20T16:00:00.000Z",
    createdAt: "2026-12-20T06:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
    closedAt: "2026-12-20T09:00:00.000Z",
    activityHistory: [],
  },
];

describe("Coordinator operations & SLA logic", () => {
  it("handles empty database state gracefully", () => {
    const metrics = computeOperationsMetrics([], [], BASE_NOW);
    assert.equal(metrics.totalReported, 0);
    assert.equal(metrics.openCount, 0);
    assert.equal(metrics.overdueCount, 0);
    assert.equal(metrics.avgResolutionHours, null);
  });

  it("calculates operations metrics and overdue SLAs accurately", () => {
    const metrics = computeOperationsMetrics(
      SAMPLE_ISSUES,
      SAMPLE_WORKERS,
      BASE_NOW
    );
    assert.equal(metrics.totalReported, 2);
    assert.equal(metrics.openCount, 1);
    assert.equal(metrics.resolvedCount, 1);
    assert.equal(metrics.overdueCount, 1);
    assert.equal(metrics.activeWorkersCount, 2);
    assert.equal(metrics.avgResolutionHours, 3);
  });

  it("computes SLA status for overdue and resolved issues", () => {
    const overdue = getSlaStatus("2026-12-20T10:00:00.000Z", "reported", BASE_NOW);
    assert.equal(overdue.overdue, true);
    assert.match(overdue.label, /Overdue/);

    const resolved = getSlaStatus("2026-12-20T10:00:00.000Z", "resolved", BASE_NOW);
    assert.equal(resolved.overdue, false);
    assert.equal(resolved.label, "Met");
  });

  it("recommends workers based on ward match and workload", () => {
    const recs = recommendWorkersForIssue(
      SAMPLE_ISSUES[0],
      SAMPLE_WORKERS,
      SAMPLE_ISSUES
    );
    assert.equal(recs[0].worker.id, "w1");
    assert.ok(recs[0].reasons.some((r) => r.includes("Ward 1")));
  });

  it("includes wards with zero complaints in ward intelligence", () => {
    const wardStats = computeWardIntelligence(
      ["Ward 1", "Ward 3"],
      SAMPLE_ISSUES,
      BASE_NOW
    );
    assert.equal(wardStats.length, 2);
    const ward3 = wardStats.find((w) => w.ward === "Ward 3");
    assert.ok(ward3);
    assert.equal(ward3.total, 0);
    assert.equal(ward3.topCategory, null);
  });

  it("computes worker performance metrics from actual issues", () => {
    const workerStats = computeWorkerMetrics(SAMPLE_WORKERS, SAMPLE_ISSUES);
    const asha = workerStats.find((w) => w.worker.id === "w1");
    assert.ok(asha);
    assert.equal(asha.completedCount, 1);
    assert.equal(asha.assignedCount, 0);
  });
});
