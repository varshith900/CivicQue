"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Calendar,
  ClipboardList,
  ExternalLink,
  History,
  MapPin,
  Navigation,
  Play,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useCivic } from "@/context/CivicContext";
import { filterWorkerTasks } from "@/lib/auth/identity";
import { CATEGORY_LABELS, SanitationIssue } from "@/types/civic";
import { uploadIssuePhoto, validateImageFile } from "@/lib/firebase/storage";
import {
  cacheWorkerTasks,
  computeWorkerDashboardMetrics,
  loadCachedWorkerTasks,
} from "@/lib/worker/operations";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PriorityBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/StateFeedback";
import { NotificationCentre } from "@/components/resident/NotificationCentre";
import { WorkerTaskDetailModal } from "@/components/worker/WorkerTaskDetailModal";

const SanitationMap = dynamic(
  () => import("@/components/map/SanitationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-xl border border-[#263C56] bg-[#0B1F36]" />
    ),
  }
);

type WorkerTab = "tasks" | "map" | "history";
type TaskFilter =
  | "all"
  | "assigned"
  | "in_progress"
  | "pending_verification"
  | "resolved";

function formatShortDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function WorkerDashboard() {
  const {
    issues,
    currentUser,
    isAuthLoading,
    isIssuesLoading,
    issuesError,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    updateIssueStatus,
    submitCompletionProof,
    addToast,
  } = useCivic();

  const [activeTab, setActiveTab] = useState<WorkerTab>("tasks");
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const [nowMs] = useState<number>(() => Date.now());

  const [afterPhotos, setAfterPhotos] = useState<Record<string, string>>({});
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>(
    {}
  );
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const workerId = currentUser?.id ?? "";
  const workerName = currentUser?.fullName ?? "Field Worker";
  const workerWard = currentUser?.wardName ?? "Unassigned Ward";

  const liveWorkerTasks = useMemo(
    () => filterWorkerTasks(issues, currentUser?.id),
    [issues, currentUser?.id]
  );

  useEffect(() => {
    if (workerId && liveWorkerTasks.length > 0) {
      cacheWorkerTasks(workerId, liveWorkerTasks);
    }
  }, [workerId, liveWorkerTasks]);

  const workerTasks = useMemo(() => {
    if (liveWorkerTasks.length > 0 || !isOffline || !workerId) {
      return liveWorkerTasks;
    }
    return loadCachedWorkerTasks(workerId);
  }, [liveWorkerTasks, isOffline, workerId]);

  const metrics = useMemo(
    () => computeWorkerDashboardMetrics(workerTasks, nowMs),
    [workerTasks, nowMs]
  );

  const filteredTasks = useMemo(() => {
    if (taskFilter === "all") return workerTasks;
    return workerTasks.filter((t) => t.status === taskFilter);
  }, [workerTasks, taskFilter]);

  const selectedTask: SanitationIssue | null = useMemo(
    () => workerTasks.find((t) => t.id === selectedTaskId) ?? null,
    [workerTasks, selectedTaskId]
  );

  const handleAfterPhotoUpload = async (
    issueId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setUploadErrors((prev) => ({ ...prev, [issueId]: validationError }));
      addToast({
        title: "Invalid Image",
        description: validationError,
        variant: "error",
      });
      return;
    }

    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[issueId];
      return next;
    });

    const localPreview = URL.createObjectURL(file);
    setAfterPhotos((prev) => ({ ...prev, [issueId]: localPreview }));
    setUploadingId(issueId);
    setUploadProgress((prev) => ({ ...prev, [issueId]: 10 }));

    try {
      const publicUrl = await uploadIssuePhoto(
        file,
        "after",
        (pct) => {
          setUploadProgress((prev) => ({ ...prev, [issueId]: pct }));
        },
        { issueId }
      );
      setAfterPhotos((prev) => ({ ...prev, [issueId]: publicUrl }));
      setUploadProgress((prev) => ({ ...prev, [issueId]: 100 }));
      addToast({
        title: "Photo uploaded",
        description: "After-cleanup photo is ready to submit.",
        variant: "success",
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload photo.";
      setUploadErrors((prev) => ({ ...prev, [issueId]: msg }));
      addToast({
        title: "Upload failed",
        description: msg,
        variant: "error",
      });
    } finally {
      setUploadingId(null);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-[#10243D]" />
        <div className="h-48 animate-pulse rounded-2xl bg-[#10243D]" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <h2 className="text-lg font-semibold text-[#F5F8FF]">
            Sign in required
          </h2>
          <p className="max-w-md text-sm text-[#A5B4C8]">
            Please sign in with your CivicQue Field Worker account to view your
            assigned tasks.
          </p>
          <Link href="/login">
            <Button variant="primary">Sign In</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const filterTabs: { id: TaskFilter; label: string }[] = [
    { id: "all", label: `All (${workerTasks.length})` },
    { id: "assigned", label: `Assigned (${metrics.assignedCount})` },
    { id: "in_progress", label: `In Progress (${metrics.inProgressCount})` },
    {
      id: "pending_verification",
      label: `Pending (${metrics.pendingVerificationCount})`,
    },
    { id: "resolved", label: `Completed (${metrics.completedCount})` },
  ];

  return (
    <div className="space-y-5 pb-8">
      {/* Mobile-First Welcome Header */}
      <div className="civic-preserve-dark relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#263C56] bg-gradient-to-r from-[#0B1F36] via-[#10243D] to-[#0D2B3D] p-5 text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:flex-row sm:items-center">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#E6B65C] via-[#13B8A6] to-[#16A67A]" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[#E6B65C]/40 bg-[#E6B65C]/15 px-2.5 py-0.5 text-xs font-medium text-[#E6B65C]">
              Field Operations
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#263C56] bg-[#0B1F36] px-2.5 py-0.5 text-xs text-[#F5F8FF]">
              <MapPin className="h-3 w-3 text-[#13B8A6]" />
              {workerWard}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                isOffline
                  ? "border-[#E6B65C]/40 bg-[#E6B65C]/15 text-[#E6B65C]"
                  : "border-[#16A67A]/40 bg-[#16A67A]/15 text-[#34D399]"
              }`}
            >
              {isOffline ? (
                <>
                  <WifiOff className="h-3 w-3" /> Offline Mode
                </>
              ) : (
                <>
                  <Wifi className="h-3 w-3" /> Online
                </>
              )}
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#F5F8FF] sm:text-2xl">
            Hello, {workerName.split(/\s+/)[0]}
          </h1>
          <p className="text-xs text-[#A5B4C8] sm:text-sm">
            {metrics.assignedCount + metrics.inProgressCount} active task(s) •{" "}
            {metrics.completedTodayCount} completed today
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          <NotificationCentre
            notifications={notifications}
            onMarkRead={markNotificationRead}
            onMarkAllRead={markAllNotificationsRead}
            onSelectIssue={(id) => {
              const found = workerTasks.find((t) => t.id === id);
              if (found) setSelectedTaskId(id);
            }}
          />
        </div>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A5B4C8]">
              Assigned
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-purple-300">
              {metrics.assignedCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A5B4C8]">
              Urgent
            </p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                metrics.urgentCount > 0 ? "text-red-400" : "text-[#F5F8FF]"
              }`}
            >
              {metrics.urgentCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A5B4C8]">
              In Progress
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#63D8E8]">
              {metrics.inProgressCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A5B4C8]">
              Completed (7d)
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#34D399]">
              {metrics.completedThisWeekCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div
        className="grid grid-cols-3 gap-2 rounded-2xl border border-[#263C56] bg-[#0B1F36] p-1.5"
        role="tablist"
        aria-label="Worker workspace sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "tasks"}
          onClick={() => setActiveTab("tasks")}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
            activeTab === "tasks"
              ? "bg-gradient-to-r from-[#1769FF] to-[#13B8A6] text-[#F5F8FF]"
              : "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          <span>My Tasks</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "map"}
          onClick={() => setActiveTab("map")}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
            activeTab === "map"
              ? "bg-gradient-to-r from-[#1769FF] to-[#13B8A6] text-[#F5F8FF]"
              : "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
          }`}
        >
          <MapPin className="h-4 w-4" />
          <span>Map</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "history"}
          onClick={() => setActiveTab("history")}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
            activeTab === "history"
              ? "bg-gradient-to-r from-[#1769FF] to-[#13B8A6] text-[#F5F8FF]"
              : "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
          }`}
        >
          <History className="h-4 w-4" />
          <span>History</span>
        </button>
      </div>

      {/* Tab 1: My Tasks */}
      {activeTab === "tasks" && (
        <div className="space-y-4">
          <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {filterTabs.map((tab) => {
              const active = taskFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTaskFilter(tab.id)}
                  className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#1769FF] to-[#13B8A6] text-[#F5F8FF]"
                      : "border border-[#263C56] bg-[#10243D] text-[#A5B4C8] hover:border-[#3D8BFF]/40 hover:text-[#F5F8FF]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {isIssuesLoading ? (
            <div className="space-y-3">
              <div className="h-32 animate-pulse rounded-xl bg-[#10243D]" />
              <div className="h-32 animate-pulse rounded-xl bg-[#10243D]" />
            </div>
          ) : issuesError && workerTasks.length === 0 ? (
            <EmptyState title="Unable to load tasks" message={issuesError} />
          ) : filteredTasks.length === 0 ? (
            <EmptyState
              title="No tasks in this view"
              message="Assigned sanitation tasks will appear here."
            />
          ) : (
            <div className="space-y-3">
              {filteredTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-2xl border border-[#263C56] bg-[#10243D] p-4 shadow-[var(--shadow-card)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#152C48] px-2 py-0.5 font-mono text-xs font-semibold text-[#63D8E8]">
                        {task.id}
                      </span>
                      <StatusBadge status={task.status} />
                      <PriorityBadge priority={task.priority} />
                    </div>
                    <span className="flex items-center gap-1 text-xs text-[#A5B4C8]">
                      <Calendar className="h-3 w-3" />
                      SLA: {formatShortDate(task.slaDeadline)}
                    </span>
                  </div>

                  <h3 className="mt-2 font-semibold text-[#F5F8FF]">
                    {task.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[#A5B4C8]">
                    {task.description}
                  </p>

                  <div className="mt-2 flex items-center gap-1.5 text-xs text-[#A5B4C8]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#13B8A6]" />
                    <span className="truncate">
                      {task.ward} • {task.address}
                    </span>
                  </div>

                  {task.rejectionReason && task.status !== "resolved" && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-500/15 px-2.5 py-1.5 text-xs text-red-200">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                      <span className="truncate">
                        Rejected: {task.rejectionReason}
                      </span>
                    </div>
                  )}

                  <div className="mt-3 flex flex-col gap-2 border-t border-[#263C56] pt-3 sm:flex-row sm:items-center">
                    {task.status === "assigned" && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={isOffline}
                        onClick={() =>
                          updateIssueStatus(task.id, "in_progress", workerName)
                        }
                        leftIcon={<Play className="h-3.5 w-3.5" />}
                        className="min-h-[44px] w-full sm:flex-1"
                      >
                        Start Work
                      </Button>
                    )}
                    <Button
                      variant={task.status === "assigned" ? "outline" : "primary"}
                      size="sm"
                      onClick={() => setSelectedTaskId(task.id)}
                      className="min-h-[44px] w-full sm:flex-1"
                    >
                      {task.status === "in_progress"
                        ? "Complete & Upload Proof"
                        : "Open Task"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Map & Nearby */}
      {activeTab === "map" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Assigned Task Locations</CardTitle>
              <CardDescription>
                Tap a pin or use Directions to navigate to the site.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SanitationMap issues={workerTasks} heightClass="h-72" />
            </CardContent>
          </Card>

          <div className="space-y-2.5">
            {workerTasks
              .filter((t) => t.status !== "resolved")
              .map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#263C56] bg-[#10243D] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#F5F8FF]">
                      {t.title}
                    </p>
                    <p className="truncate text-xs text-[#A5B4C8]">
                      {t.ward} • {t.address}
                    </p>
                  </div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#13B8A6]/40 bg-[#13B8A6]/15 px-3.5 py-2 text-xs font-semibold text-[#63D8E8] hover:bg-[#13B8A6]/25 sm:min-h-[38px] sm:w-auto"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Directions
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Tab 3: Work History */}
      {activeTab === "history" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Personal Work History</CardTitle>
            <CardDescription>
              Calculated from your actual assigned and completed issue records.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-3 text-center">
                <p className="text-xs text-[#A5B4C8]">Completed</p>
                <p className="mt-1 text-xl font-bold text-[#34D399]">
                  {metrics.completedCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-3 text-center">
                <p className="text-xs text-[#A5B4C8]">Pending Review</p>
                <p className="mt-1 text-xl font-bold text-[#E6B65C]">
                  {metrics.pendingVerificationCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-3 text-center">
                <p className="text-xs text-[#A5B4C8]">Rejected</p>
                <p className="mt-1 text-xl font-bold text-red-400">
                  {metrics.rejectedCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-3 text-center">
                <p className="text-xs text-[#A5B4C8]">Avg Time</p>
                <p className="mt-1 text-xl font-bold text-[#63D8E8]">
                  {metrics.avgCompletionHours !== null
                    ? `${metrics.avgCompletionHours}h`
                    : "—"}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
                Recent Completed &amp; Active Tasks
              </p>
              {workerTasks.length === 0 ? (
                <EmptyState
                  title="No task history yet"
                  message="Your completed and active tasks will appear here."
                />
              ) : (
                workerTasks.slice(0, 6).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTaskId(t.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-3 text-left transition-colors hover:border-[#3D8BFF]/50 hover:bg-[#152C48] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F5F8FF]">
                        {t.title}
                      </p>
                      <p className="text-xs text-[#A5B4C8]">
                        {CATEGORY_LABELS[t.category]} •{" "}
                        {formatShortDate(t.updatedAt)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={t.status} />
                    </div>
                  </button>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Task Detail & Execution Modal */}
      <WorkerTaskDetailModal
        task={selectedTask}
        workerId={workerId}
        workerName={workerName}
        isOffline={isOffline}
        onClose={() => setSelectedTaskId(null)}
        onStartWork={(id) => updateIssueStatus(id, "in_progress", workerName)}
        onUploadAfterPhoto={handleAfterPhotoUpload}
        onSubmitProof={(id, url, note) =>
          submitCompletionProof(id, url, note)
        }
        afterPhotoUrl={selectedTask ? afterPhotos[selectedTask.id] : undefined}
        uploadProgress={selectedTask ? uploadProgress[selectedTask.id] : 0}
        isUploading={
          selectedTask ? uploadingId === selectedTask.id : false
        }
        uploadError={selectedTask ? uploadErrors[selectedTask.id] : undefined}
      />
    </div>
  );
}
