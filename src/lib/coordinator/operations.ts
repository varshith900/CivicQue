import { CATEGORY_LABELS } from "@/types/civic";
import type {
  FieldWorker,
  IssueCategory,
  IssueStatus,
  SanitationIssue,
} from "@/types/civic";

export interface SlaStatusInfo {
  label: string;
  overdue: boolean;
  approaching: boolean;
  msLeft: number;
}

export function getSlaStatus(
  slaDeadline: string,
  status: IssueStatus,
  nowMs: number = Date.now()
): SlaStatusInfo {
  if (status === "resolved") {
    return { label: "Met", overdue: false, approaching: false, msLeft: Infinity };
  }
  const deadlineMs = new Date(slaDeadline).getTime();
  if (Number.isNaN(deadlineMs)) {
    return { label: "No SLA", overdue: false, approaching: false, msLeft: Infinity };
  }
  const msLeft = deadlineMs - nowMs;
  const absMins = Math.floor(Math.abs(msLeft) / 60000);
  const hrs = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const formatted = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

  if (msLeft < 0) {
    return {
      label: `Overdue (${formatted})`,
      overdue: true,
      approaching: false,
      msLeft,
    };
  }
  if (msLeft < 2 * 60 * 60 * 1000) {
    return {
      label: `${formatted} left`,
      overdue: false,
      approaching: true,
      msLeft,
    };
  }
  return {
    label: `${formatted} left`,
    overdue: false,
    approaching: false,
    msLeft,
  };
}

export interface OperationsMetrics {
  totalReported: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  overdueCount: number;
  activeWorkersCount: number;
  avgResolutionHours: number | null;
}

export function computeOperationsMetrics(
  issues: SanitationIssue[],
  workers: FieldWorker[],
  nowMs: number = Date.now()
): OperationsMetrics {
  let openCount = 0;
  let inProgressCount = 0;
  let resolvedCount = 0;
  let overdueCount = 0;
  const resolutionHours: number[] = [];

  for (const issue of issues) {
    if (issue.status === "reported" || issue.status === "assigned") {
      openCount += 1;
    } else if (
      issue.status === "in_progress" ||
      issue.status === "pending_verification"
    ) {
      inProgressCount += 1;
    } else if (issue.status === "resolved") {
      resolvedCount += 1;
      const start = new Date(issue.createdAt).getTime();
      const end = new Date(issue.closedAt || issue.updatedAt).getTime();
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        resolutionHours.push((end - start) / (1000 * 60 * 60));
      }
    }

    if (issue.status !== "resolved") {
      const sla = getSlaStatus(issue.slaDeadline, issue.status, nowMs);
      if (sla.overdue) overdueCount += 1;
    }
  }

  const avgResolutionHours =
    resolutionHours.length > 0
      ? Number(
          (
            resolutionHours.reduce((sum, h) => sum + h, 0) /
            resolutionHours.length
          ).toFixed(1)
        )
      : null;

  return {
    totalReported: issues.length,
    openCount,
    inProgressCount,
    resolvedCount,
    overdueCount,
    activeWorkersCount: workers.length,
    avgResolutionHours,
  };
}

export interface WorkerRecommendation {
  worker: FieldWorker;
  score: number;
  activeCount: number;
  reasons: string[];
}

export function recommendWorkersForIssue(
  issue: SanitationIssue,
  workers: FieldWorker[],
  allIssues: SanitationIssue[]
): WorkerRecommendation[] {
  return workers
    .map((worker) => {
      let score = 0;
      const reasons: string[] = [];

      const workerIssues = allIssues.filter(
        (i) => i.assignedToId === worker.id || i.assignedTo === worker.name
      );
      const activeCount = workerIssues.filter(
        (i) => i.status !== "resolved"
      ).length;

      if (worker.ward && worker.ward === issue.ward) {
        score += 50;
        reasons.push(`Assigned to ${issue.ward}`);
      }

      if (activeCount === 0) {
        score += 30;
        reasons.push("No active tasks");
      } else if (activeCount <= 2) {
        score += 20;
        reasons.push(`Low workload (${activeCount} active)`);
      } else {
        score += Math.max(0, 15 - activeCount * 3);
        reasons.push(`${activeCount} active tasks`);
      }

      const categoryResolved = workerIssues.filter(
        (i) => i.status === "resolved" && i.category === issue.category
      ).length;
      if (categoryResolved > 0) {
        score += Math.min(20, categoryResolved * 5);
        reasons.push(
          `Resolved ${categoryResolved} ${CATEGORY_LABELS[issue.category]} task(s)`
        );
      }

      return { worker, score, activeCount, reasons };
    })
    .sort((a, b) => b.score - a.score || a.activeCount - b.activeCount);
}

export interface WardIntelligenceItem {
  ward: string;
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  overdue: number;
  avgResolutionHours: number | null;
  topCategory: IssueCategory | null;
}

export function computeWardIntelligence(
  wards: string[],
  issues: SanitationIssue[],
  nowMs: number = Date.now()
): WardIntelligenceItem[] {
  const allWardNames = Array.from(
    new Set([...wards, ...issues.map((i) => i.ward).filter(Boolean)])
  );

  return allWardNames.map((ward) => {
    const wardIssues = issues.filter((i) => i.ward === ward);
    const metrics = computeOperationsMetrics(wardIssues, [], nowMs);

    const catCounts = new Map<IssueCategory, number>();
    for (const i of wardIssues) {
      catCounts.set(i.category, (catCounts.get(i.category) ?? 0) + 1);
    }
    let topCategory: IssueCategory | null = null;
    let maxCat = 0;
    for (const [cat, count] of catCounts.entries()) {
      if (count > maxCat) {
        maxCat = count;
        topCategory = cat;
      }
    }

    return {
      ward,
      total: metrics.totalReported,
      open: metrics.openCount,
      inProgress: metrics.inProgressCount,
      resolved: metrics.resolvedCount,
      overdue: metrics.overdueCount,
      avgResolutionHours: metrics.avgResolutionHours,
      topCategory,
    };
  });
}

export interface WorkerPerformanceItem {
  worker: FieldWorker;
  assignedCount: number;
  completedCount: number;
  totalHandled: number;
  avgResolutionHours: number | null;
  recentTasks: SanitationIssue[];
}

export function computeWorkerMetrics(
  workers: FieldWorker[],
  issues: SanitationIssue[]
): WorkerPerformanceItem[] {
  return workers.map((worker) => {
    const workerIssues = issues
      .filter(
        (i) => i.assignedToId === worker.id || i.assignedTo === worker.name
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const assignedCount = workerIssues.filter(
      (i) => i.status !== "resolved"
    ).length;
    const completed = workerIssues.filter((i) => i.status === "resolved");
    const resolutionHours: number[] = [];

    for (const i of completed) {
      const start = new Date(i.assignedAt || i.createdAt).getTime();
      const end = new Date(i.closedAt || i.updatedAt).getTime();
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        resolutionHours.push((end - start) / (1000 * 60 * 60));
      }
    }

    const avgResolutionHours =
      resolutionHours.length > 0
        ? Number(
            (
              resolutionHours.reduce((sum, h) => sum + h, 0) /
              resolutionHours.length
            ).toFixed(1)
          )
        : null;

    return {
      worker,
      assignedCount,
      completedCount: completed.length,
      totalHandled: workerIssues.length,
      avgResolutionHours,
      recentTasks: workerIssues.slice(0, 3),
    };
  });
}
