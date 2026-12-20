"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  MapPin,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import { useCivic } from "@/context/CivicContext";
import {
  CATEGORY_LABELS,
  IssuePriority,
  PRIORITY_LABELS,
  SanitationIssue,
  STATUS_LABELS,
} from "@/types/civic";
import {
  computeOperationsMetrics,
  computeWardIntelligence,
  computeWorkerMetrics,
  getSlaStatus,
  recommendWorkersForIssue,
} from "@/lib/coordinator/operations";
import { computeHotspots } from "@/lib/analytics";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PriorityBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/StateFeedback";
import { VerificationWorkspaceModal } from "@/components/coordinator/VerificationWorkspaceModal";

const SanitationMap = dynamic(
  () => import("@/components/map/SanitationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 w-full animate-pulse rounded-xl border border-[#263C56] bg-[#0B1F36]" />
    ),
  }
);

type CommandTab =
  | "dispatch"
  | "verification"
  | "map"
  | "workers"
  | "wards";

type SortOption = "sla" | "priority" | "upvotes" | "oldest";

const PRIORITY_WEIGHT: Record<IssuePriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function CoordinatorDashboard() {
  const {
    issues,
    workers,
    wards,
    slaConfigs,
    isIssuesLoading,
    issuesError,
    assignWorker,
    updateIssueStatus,
    rejectVerification,
    updateIssuePriority,
    updateSlaConfig,
  } = useCivic();

  const [activeTab, setActiveTab] = useState<CommandTab>("dispatch");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [search, setSearch] = useState("");
  const [wardFilter, setWardFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortOption>("sla");

  const [workspaceIssueId, setWorkspaceIssueId] = useState<string | null>(null);
  const [showSlaModal, setShowSlaModal] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const metrics = useMemo(
    () => computeOperationsMetrics(issues, workers, nowMs),
    [issues, workers, nowMs]
  );

  const wardIntelligence = useMemo(
    () => computeWardIntelligence(wards, issues, nowMs),
    [wards, issues, nowMs]
  );

  const workerMetrics = useMemo(
    () => computeWorkerMetrics(workers, issues),
    [workers, issues]
  );

  const pendingVerificationIssues = useMemo(
    () => issues.filter((i) => i.status === "pending_verification"),
    [issues]
  );

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issues
      .filter((issue) => {
        if (wardFilter !== "all" && issue.ward !== wardFilter) return false;
        if (categoryFilter !== "all" && issue.category !== categoryFilter)
          return false;
        if (priorityFilter !== "all" && issue.priority !== priorityFilter)
          return false;
        if (statusFilter !== "all" && issue.status !== statusFilter)
          return false;
        if (!q) return true;
        return (
          issue.id.toLowerCase().includes(q) ||
          issue.title.toLowerCase().includes(q) ||
          issue.address.toLowerCase().includes(q) ||
          issue.ward.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "sla") {
          return (
            getSlaStatus(a.slaDeadline, a.status, nowMs).msLeft -
            getSlaStatus(b.slaDeadline, b.status, nowMs).msLeft
          );
        }
        if (sortBy === "priority") {
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        }
        if (sortBy === "upvotes") {
          return b.upvotes - a.upvotes;
        }
        return a.createdAt.localeCompare(b.createdAt);
      });
  }, [
    issues,
    search,
    wardFilter,
    categoryFilter,
    priorityFilter,
    statusFilter,
    sortBy,
    nowMs,
  ]);

  const hotspots = useMemo(
    () => computeHotspots(filteredIssues).filter((h) => h.reportCount >= 2),
    [filteredIssues]
  );

  const workspaceIssue: SanitationIssue | null = useMemo(
    () => issues.find((i) => i.id === workspaceIssueId) ?? null,
    [issues, workspaceIssueId]
  );

  const tabs: { id: CommandTab; label: string; count?: number }[] = [
    { id: "dispatch", label: "Dispatch Queue", count: filteredIssues.length },
    {
      id: "verification",
      label: "Verification",
      count: pendingVerificationIssues.length,
    },
    { id: "map", label: "Municipal Map" },
    { id: "workers", label: "Workers", count: workers.length },
    { id: "wards", label: "Ward Intelligence", count: wardIntelligence.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="civic-preserve-dark relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#263C56] bg-gradient-to-r from-[#0B1F36] via-[#10243D] to-[#0D2B3D] p-6 text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:flex-row sm:items-center">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1769FF] via-[#13B8A6] to-[#16A67A]" />
        <div>
          <span className="inline-flex items-center rounded-full border border-[#13B8A6]/40 bg-[#13B8A6]/15 px-2.5 py-0.5 text-xs font-medium text-[#63D8E8]">
            Municipal Command Centre
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F5F8FF]">
            Sanitation Operations &amp; Dispatch
          </h1>
          <p className="mt-1 text-sm text-[#A5B4C8]">
            Monitor ward SLAs, dispatch registered field workers, and verify
            completed cleanups.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowSlaModal(true)}
          leftIcon={<Settings2 className="h-4 w-4 text-[#63D8E8]" />}
        >
          SLA Targets
        </Button>
      </div>

      {/* Operations Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5 pt-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#A5B4C8]">
                Total / Open
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#F5F8FF]">
                {metrics.totalReported}{" "}
                <span className="text-sm font-medium text-[#E6B65C]">
                  ({metrics.openCount} open)
                </span>
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#3D8BFF]/30 bg-[#1769FF]/15 text-[#3D8BFF]">
              <Activity className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5 pt-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#A5B4C8]">
                In Progress / Completed
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#63D8E8]">
                {metrics.inProgressCount}{" "}
                <span className="text-sm font-medium text-[#34D399]">
                  / {metrics.resolvedCount}
                </span>
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#16A67A]/30 bg-[#16A67A]/15 text-[#16A67A]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5 pt-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#A5B4C8]">
                Overdue SLA
              </p>
              <p
                className={`mt-1 text-2xl font-bold tabular-nums ${
                  metrics.overdueCount > 0 ? "text-red-400" : "text-[#F5F8FF]"
                }`}
              >
                {metrics.overdueCount}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-400/30 bg-red-500/15 text-red-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5 pt-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#A5B4C8]">
                Workers / Avg Resolution
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#F5F8FF]">
                {metrics.activeWorkersCount}{" "}
                <span className="text-sm font-medium text-[#A5B4C8]">
                  •{" "}
                  {metrics.avgResolutionHours !== null
                    ? `${metrics.avgResolutionHours}h`
                    : "—"}
                </span>
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#13B8A6]/30 bg-[#13B8A6]/15 text-[#63D8E8]">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div
        className="flex flex-nowrap gap-2 overflow-x-auto border-b border-[#263C56] pb-3 sm:flex-wrap sm:overflow-visible"
        role="tablist"
        aria-label="Command centre sections"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-[#1769FF] to-[#13B8A6] text-[#F5F8FF] shadow-xs"
                  : "border border-[#263C56] bg-[#10243D] text-[#A5B4C8] hover:border-[#3D8BFF]/40 hover:text-[#F5F8FF]"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    active
                      ? "bg-[#071426]/40 text-[#F5F8FF]"
                      : "bg-[#0B1F36] text-[#63D8E8]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Dispatch Queue */}
      {activeTab === "dispatch" && (
        <Card>
          <CardHeader className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Dispatch Queue</CardTitle>
                <CardDescription>
                  Filter, prioritize, and assign registered field workers.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, title, street..."
                  aria-label="Search dispatch queue"
                  className="h-10 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-9 pr-3 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <select
                value={wardFilter}
                onChange={(e) => setWardFilter(e.target.value)}
                aria-label="Filter by ward"
                className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-2.5 text-xs text-[#F5F8FF]"
              >
                <option value="all">All Wards</option>
                {wards.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-2.5 text-xs text-[#F5F8FF]"
              >
                <option value="all">All Categories</option>
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by priority"
                className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-2.5 text-xs text-[#F5F8FF]"
              >
                <option value="all">All Priorities</option>
                {Object.entries(PRIORITY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-2.5 text-xs text-[#F5F8FF]"
              >
                <option value="all">All Statuses</option>
                {Object.entries(STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5">
                <ArrowUpDown className="h-4 w-4 shrink-0 text-[#63D8E8]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort dispatch queue"
                  className="h-10 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] px-2.5 text-xs text-[#F5F8FF]"
                >
                  <option value="sla">Sort: SLA Urgency</option>
                  <option value="priority">Sort: Priority</option>
                  <option value="upvotes">Sort: Upvotes</option>
                  <option value="oldest">Sort: Oldest First</option>
                </select>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {isIssuesLoading ? (
              <div className="space-y-3">
                <div className="h-24 animate-pulse rounded-xl bg-[#0B1F36]" />
                <div className="h-24 animate-pulse rounded-xl bg-[#0B1F36]" />
              </div>
            ) : issuesError ? (
              <EmptyState
                title="Unable to load dispatch queue"
                message={issuesError}
              />
            ) : filteredIssues.length === 0 ? (
              <EmptyState
                title="No matching issues"
                message="Try adjusting your ward, category, or status filters."
              />
            ) : (
              <div className="space-y-3">
                {filteredIssues.map((issue) => {
                  const sla = getSlaStatus(issue.slaDeadline, issue.status, nowMs);
                  const recommendations = recommendWorkersForIssue(
                    issue,
                    workers,
                    issues
                  );
                  const topRec = recommendations[0];

                  return (
                    <div
                      key={issue.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4 transition-colors hover:border-[#3D8BFF]/40 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#152C48] px-2 py-0.5 font-mono text-xs font-semibold text-[#63D8E8]">
                            {issue.id}
                          </span>
                          <StatusBadge status={issue.status} />
                          <PriorityBadge priority={issue.priority} />
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
                              sla.overdue
                                ? "border-red-400/40 bg-red-500/15 text-red-300"
                                : sla.approaching
                                  ? "border-[#E6B65C]/40 bg-[#E6B65C]/15 text-[#E6B65C]"
                                  : "border-[#263C56] bg-[#10243D] text-[#A5B4C8]"
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {sla.label}
                          </span>
                        </div>

                        <h3 className="font-semibold text-[#F5F8FF]">
                          {issue.title}
                        </h3>
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A5B4C8]">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#13B8A6]" />
                            {issue.ward} • {issue.address}
                          </span>
                          <span>{CATEGORY_LABELS[issue.category]}</span>
                          <span>Upvotes: {issue.upvotes}</span>
                        </p>

                        {topRec && issue.status !== "resolved" && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#63D8E8]">
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#13B8A6]/35 bg-[#13B8A6]/15 px-2 py-0.5 font-medium">
                              <Sparkles className="h-3 w-3 text-[#63D8E8]" />
                              Recommended: {topRec.worker.name}
                            </span>
                            <span className="text-[#A5B4C8]">
                              ({topRec.reasons.join(" • ")})
                            </span>
                            {issue.assignedToId !== topRec.worker.id && (
                              <button
                                type="button"
                                onClick={() =>
                                  assignWorker(
                                    issue.id,
                                    topRec.worker.name,
                                    topRec.worker.id
                                  )
                                }
                                className="font-semibold text-[#34D399] hover:underline cursor-pointer"
                              >
                                Confirm &amp; Assign
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:shrink-0">
                        <select
                          aria-label={`Priority for ${issue.id}`}
                          value={issue.priority}
                          onChange={(e) =>
                            updateIssuePriority(
                              issue.id,
                              e.target.value as IssuePriority
                            )
                          }
                          className="h-10 min-w-[105px] flex-1 rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 text-xs text-[#F5F8FF] sm:h-9 sm:flex-none"
                        >
                          {Object.entries(PRIORITY_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Assign worker for ${issue.id}`}
                          value={issue.assignedToId || ""}
                          onChange={(e) => {
                            const w = workers.find(
                              (item) => item.id === e.target.value
                            );
                            if (w) {
                              assignWorker(issue.id, w.name, w.id);
                            }
                          }}
                          className="h-10 min-w-[150px] flex-1 rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 text-xs text-[#F5F8FF] sm:h-9 sm:flex-none"
                        >
                          <option value="">
                            {issue.assignedToName
                              ? `Assigned: ${issue.assignedToName}`
                              : "Assign worker..."}
                          </option>
                          {workers.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.ward})
                            </option>
                          ))}
                        </select>

                        {sla.overdue && issue.priority !== "urgent" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateIssuePriority(issue.id, "urgent")}
                          >
                            Escalate
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setWorkspaceIssueId(issue.id)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Inspect
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 2: Verification Queue */}
      {activeTab === "verification" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#63D8E8]" />
              Verification Workspace
            </CardTitle>
            <CardDescription>
              Review worker completion proofs and advisory AI assessments before
              resolving.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {pendingVerificationIssues.length === 0 ? (
              <EmptyState
                title="No issues pending verification"
                message="Completed worker tasks awaiting coordinator sign-off will appear here."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {pendingVerificationIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#63D8E8]">
                          {issue.id}
                        </span>
                        <StatusBadge status={issue.status} />
                      </div>
                      <h3 className="font-semibold text-[#F5F8FF]">
                        {issue.title}
                      </h3>
                      <p className="text-xs text-[#A5B4C8]">
                        {issue.ward} • Worker:{" "}
                        {issue.assignedToName || issue.assignedTo || "—"}
                      </p>
                      {issue.aiVerification && (
                        <p className="text-xs font-medium text-[#34D399]">
                          AI Advisory: {issue.aiVerification.recommendation} (
                          {Math.round(
                            issue.aiVerification.confidence_score * 100
                          )}
                          %)
                        </p>
                      )}
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setWorkspaceIssueId(issue.id)}
                    >
                      Open Verification Workspace
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 3: Interactive Municipal Map */}
      {activeTab === "map" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Interactive Municipal Issue Map</CardTitle>
              <CardDescription>
                Actual complaint coordinates with ward, category, and status
                filters.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SanitationMap
                issues={filteredIssues}
                heightClass="h-96"
                showFilters
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Flame className="h-4 w-4 text-[#E6B65C]" />
                Repeated Complaint Areas (Historical Clusters)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {hotspots.length === 0 ? (
                <EmptyState
                  title="No repeat clusters detected"
                  message="Areas with 2 or more complaints of the same category within 250m will appear here."
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {hotspots.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-[#E6B65C]/35 bg-[#E6B65C]/10 p-3.5 text-xs"
                    >
                      <p className="font-semibold text-[#F5F8FF]">
                        {h.categoryLabel}
                      </p>
                      <p className="mt-0.5 text-[#A5B4C8]">
                        {h.ward} • {h.areaLabel}
                      </p>
                      <p className="mt-1.5 font-medium text-[#E6B65C]">
                        {h.reportCount} reports ({h.openCount} open,{" "}
                        {h.resolvedCount} completed)
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 4: Worker Management */}
      {activeTab === "workers" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-[#63D8E8]" />
              Registered Field Workers
            </CardTitle>
            <CardDescription>
              Actual workload and task history from Firestore records.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {workerMetrics.length === 0 ? (
              <EmptyState
                title="No registered workers"
                message="Registered field workers will appear here once added."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {workerMetrics.map((wm) => (
                  <div
                    key={wm.worker.id}
                    className="space-y-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-[#F5F8FF]">
                          {wm.worker.name}
                        </h3>
                        <p className="text-xs text-[#A5B4C8]">
                          {wm.worker.ward || "Unassigned ward"}
                        </p>
                      </div>
                      <span className="rounded-full border border-[#3D8BFF]/35 bg-[#1769FF]/15 px-2.5 py-0.5 text-xs font-semibold text-[#63D8E8]">
                        {wm.assignedCount} active
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#263C56] bg-[#10243D] p-2.5 text-center text-xs">
                      <div>
                        <p className="text-[#A5B4C8]">Completed</p>
                        <p className="font-bold text-[#34D399]">
                          {wm.completedCount}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#A5B4C8]">Total</p>
                        <p className="font-bold text-[#F5F8FF]">
                          {wm.totalHandled}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#A5B4C8]">Avg Time</p>
                        <p className="font-bold text-[#63D8E8]">
                          {wm.avgResolutionHours !== null
                            ? `${wm.avgResolutionHours}h`
                            : "—"}
                        </p>
                      </div>
                    </div>

                    {wm.recentTasks.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A5B4C8]">
                          Recent Tasks
                        </p>
                        {wm.recentTasks.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between text-xs text-[#A5B4C8]"
                          >
                            <span className="truncate pr-2 text-[#F5F8FF]">
                              {t.title}
                            </span>
                            <StatusBadge status={t.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 5: Ward Intelligence */}
      {activeTab === "wards" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#63D8E8]" />
              Ward-Level Intelligence
            </CardTitle>
            <CardDescription>
              Performance across all registered ward documents, including wards
              with zero complaints.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {wardIntelligence.length === 0 ? (
              <EmptyState
                title="No ward records found"
                message="Ward documents from Firestore will appear here."
              />
            ) : (
              <>
                {/* Mobile Card Layout */}
                <div className="grid gap-3 md:hidden">
                  {wardIntelligence.map((w) => (
                    <div
                      key={w.ward}
                      className="space-y-2.5 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-[#F5F8FF]">{w.ward}</p>
                        <span className="rounded-full border border-[#263C56] bg-[#10243D] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#63D8E8]">
                          {w.total} total
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-center text-xs">
                        <div className="rounded-lg bg-[#10243D] p-2">
                          <p className="text-[11px] text-[#A5B4C8]">Open</p>
                          <p className="font-bold tabular-nums text-[#E6B65C]">
                            {w.open}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#10243D] p-2">
                          <p className="text-[11px] text-[#A5B4C8]">Active</p>
                          <p className="font-bold tabular-nums text-[#63D8E8]">
                            {w.inProgress}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#10243D] p-2">
                          <p className="text-[11px] text-[#A5B4C8]">Done</p>
                          <p className="font-bold tabular-nums text-[#34D399]">
                            {w.resolved}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#10243D] p-2">
                          <p className="text-[11px] text-[#A5B4C8]">Late</p>
                          <p className="font-bold tabular-nums text-red-400">
                            {w.overdue}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5B4C8]">
                        <span>
                          Avg Time:{" "}
                          <strong className="text-[#F5F8FF]">
                            {w.avgResolutionHours !== null
                              ? `${w.avgResolutionHours}h`
                              : "—"}
                          </strong>
                        </span>
                        <span>
                          Top:{" "}
                          <strong className="text-[#F5F8FF]">
                            {w.topCategory ? CATEGORY_LABELS[w.topCategory] : "—"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tablet / Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#263C56] text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
                        <th className="py-2.5 pr-4">Ward</th>
                        <th className="px-3 py-2.5">Total</th>
                        <th className="px-3 py-2.5">Open</th>
                        <th className="px-3 py-2.5">In Progress</th>
                        <th className="px-3 py-2.5">Completed</th>
                        <th className="px-3 py-2.5">Overdue</th>
                        <th className="px-3 py-2.5">Avg Time</th>
                        <th className="pl-3 py-2.5">Top Category</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#263C56]/70">
                      {wardIntelligence.map((w) => (
                        <tr key={w.ward} className="hover:bg-[#152C48]/50">
                          <td className="py-3 pr-4 font-medium text-[#F5F8FF]">
                            {w.ward}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[#F5F8FF]">
                            {w.total}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[#E6B65C]">
                            {w.open}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[#63D8E8]">
                            {w.inProgress}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[#34D399]">
                            {w.resolved}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-red-400">
                            {w.overdue}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[#A5B4C8]">
                            {w.avgResolutionHours !== null
                              ? `${w.avgResolutionHours}h`
                              : "—"}
                          </td>
                          <td className="pl-3 py-3 text-xs text-[#A5B4C8]">
                            {w.topCategory
                              ? CATEGORY_LABELS[w.topCategory]
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Verification & Inspection Workspace Modal */}
      <VerificationWorkspaceModal
        issue={workspaceIssue}
        onClose={() => setWorkspaceIssueId(null)}
        onApprove={(id) =>
          updateIssueStatus(id, "resolved", "Ward Coordinator")
        }
        onReject={(id, reason) => rejectVerification(id, reason)}
      />

      {/* SLA Configuration Modal */}
      <Modal
        isOpen={showSlaModal}
        onClose={() => setShowSlaModal(false)}
        title="Configure SLA Targets"
        description="Set explicit resolution targets (in hours) by priority."
      >
        <div className="space-y-3">
          {slaConfigs.map((cfg) => (
            <div
              key={cfg.id}
              className="flex items-center justify-between rounded-xl border border-[#263C56] bg-[#0B1F36] p-3"
            >
              <PriorityBadge priority={cfg.priority} />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={cfg.durationHours}
                  onChange={(e) => {
                    const hrs = Number(e.target.value);
                    if (hrs >= 1 && hrs <= 168) {
                      updateSlaConfig(cfg.priority, hrs, cfg.category);
                    }
                  }}
                  aria-label={`SLA hours for ${cfg.priority}`}
                  className="h-9 w-20 rounded-lg border border-[#263C56] bg-[#10243D] px-2 text-sm text-[#F5F8FF]"
                />
                <span className="text-xs text-[#A5B4C8]">hours</span>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
