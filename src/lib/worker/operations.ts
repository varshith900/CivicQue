import type { SanitationIssue } from "@/types/civic";

export interface WorkerDashboardMetrics {
  totalAssigned: number;
  urgentCount: number;
  assignedCount: number;
  inProgressCount: number;
  pendingVerificationCount: number;
  completedCount: number;
  completedTodayCount: number;
  completedThisWeekCount: number;
  rejectedCount: number;
  avgCompletionHours: number | null;
}

export function computeWorkerDashboardMetrics(
  tasks: SanitationIssue[],
  nowMs: number = Date.now()
): WorkerDashboardMetrics {
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const weekAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;

  let urgentCount = 0;
  let assignedCount = 0;
  let inProgressCount = 0;
  let pendingVerificationCount = 0;
  let completedCount = 0;
  let completedTodayCount = 0;
  let completedThisWeekCount = 0;
  let rejectedCount = 0;
  const completionHours: number[] = [];

  for (const task of tasks) {
    if (task.priority === "urgent" && task.status !== "resolved") {
      urgentCount += 1;
    }
    if (task.rejectionReason && task.status !== "resolved") {
      rejectedCount += 1;
    }

    if (task.status === "assigned") {
      assignedCount += 1;
    } else if (task.status === "in_progress") {
      inProgressCount += 1;
    } else if (task.status === "pending_verification") {
      pendingVerificationCount += 1;
    } else if (task.status === "resolved") {
      completedCount += 1;
      const closedMs = new Date(task.closedAt || task.updatedAt).getTime();
      if (!Number.isNaN(closedMs)) {
        if (closedMs >= todayMs) completedTodayCount += 1;
        if (closedMs >= weekAgoMs) completedThisWeekCount += 1;
        const startMs = new Date(task.assignedAt || task.createdAt).getTime();
        if (!Number.isNaN(startMs) && closedMs >= startMs) {
          completionHours.push((closedMs - startMs) / (1000 * 60 * 60));
        }
      }
    }
  }

  const avgCompletionHours =
    completionHours.length > 0
      ? Number(
          (
            completionHours.reduce((sum, h) => sum + h, 0) /
            completionHours.length
          ).toFixed(1)
        )
      : null;

  return {
    totalAssigned: tasks.length,
    urgentCount,
    assignedCount,
    inProgressCount,
    pendingVerificationCount,
    completedCount,
    completedTodayCount,
    completedThisWeekCount,
    rejectedCount,
    avgCompletionHours,
  };
}

export interface WorkerTaskDraft {
  notes: string;
  checklist: Record<string, boolean>;
  baseUpdatedAt: string;
  savedAt: string;
}

const DRAFT_PREFIX = "civicque_worker_draft_";
const CACHE_PREFIX = "civicque_worker_tasks_";

export function saveWorkerTaskDraft(
  workerId: string,
  issueId: string,
  draft: WorkerTaskDraft
): void {
  if (typeof window === "undefined" || !workerId || !issueId) return;
  try {
    window.localStorage.setItem(
      `${DRAFT_PREFIX}${workerId}_${issueId}`,
      JSON.stringify(draft)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadWorkerTaskDraft(
  workerId: string,
  issueId: string
): WorkerTaskDraft | null {
  if (typeof window === "undefined" || !workerId || !issueId) return null;
  try {
    const raw = window.localStorage.getItem(
      `${DRAFT_PREFIX}${workerId}_${issueId}`
    );
    if (!raw) return null;
    return JSON.parse(raw) as WorkerTaskDraft;
  } catch {
    return null;
  }
}

export function clearWorkerTaskDraft(workerId: string, issueId: string): void {
  if (typeof window === "undefined" || !workerId || !issueId) return;
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${workerId}_${issueId}`);
  } catch {
    // ignore
  }
}

export function cacheWorkerTasks(
  workerId: string,
  tasks: SanitationIssue[]
): void {
  if (typeof window === "undefined" || !workerId) return;
  try {
    window.localStorage.setItem(
      `${CACHE_PREFIX}${workerId}`,
      JSON.stringify(tasks)
    );
  } catch {
    // ignore
  }
}

export function loadCachedWorkerTasks(workerId: string): SanitationIssue[] {
  if (typeof window === "undefined" || !workerId) return [];
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${workerId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SanitationIssue[]) : [];
  } catch {
    return [];
  }
}

export function detectTaskConflict(
  localBaseUpdatedAt: string | undefined,
  serverIssue: SanitationIssue
): boolean {
  if (serverIssue.status === "resolved") return true;
  if (!localBaseUpdatedAt) return false;
  return serverIssue.updatedAt !== localBaseUpdatedAt;
}
