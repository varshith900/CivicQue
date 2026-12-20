"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Flame,
  MapPin,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCivic } from "@/context/CivicContext";
import { computeAccountabilityMetrics } from "@/lib/analytics";
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "@/types/civic";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

const SanitationMap = dynamic(
  () => import("@/components/map/SanitationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-96 items-center justify-center rounded-xl border border-[#263C56] bg-[#0B1F36] text-sm text-[#A5B4C8]">
        Loading interactive map...
      </div>
    ),
  }
);

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "#10243D",
  borderColor: "#263C56",
  borderRadius: "12px",
  color: "#F5F8FF",
  fontSize: "12px",
};

export default function WardAnalyticsPage() {
  const { issues, wards } = useCivic();
  const [wardFilter, setWardFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<"all" | "7d" | "30d" | "90d">("all");
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setNowMs(Date.now()));
    return () => cancelAnimationFrame(id);
  }, []);

  const filteredIssues = useMemo(() => {
    const daysMs =
      dateRange === "7d"
        ? 7 * 86400000
        : dateRange === "30d"
        ? 30 * 86400000
        : dateRange === "90d"
        ? 90 * 86400000
        : null;

    return issues.filter((issue) => {
      if (wardFilter !== "all" && issue.ward !== wardFilter) return false;
      if (categoryFilter !== "all" && issue.category !== categoryFilter) return false;
      if (priorityFilter !== "all" && issue.priority !== priorityFilter) return false;
      if (statusFilter !== "all" && issue.status !== statusFilter) return false;
      if (daysMs !== null && nowMs !== null) {
        const ts = new Date(issue.createdAt).getTime();
        if (Number.isNaN(ts) || nowMs - ts > daysMs) return false;
      }
      return true;
    });
  }, [issues, wardFilter, categoryFilter, priorityFilter, statusFilter, dateRange, nowMs]);

  const metrics = useMemo(
    () => computeAccountabilityMetrics(filteredIssues),
    [filteredIssues]
  );

  function handleExportCsv() {
    const headers = [
      "ID",
      "Title",
      "Category",
      "Ward",
      "Status",
      "Priority",
      "CreatedAt",
      "ResolvedAt",
      "Latitude",
      "Longitude",
    ];
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = filteredIssues.map((i) =>
      [
        i.id,
        i.title,
        i.category,
        i.ward,
        i.status,
        i.priority,
        i.createdAt,
        i.closedAt ?? "",
        i.latitude,
        i.longitude,
      ]
        .map(escapeCsv)
        .join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `civicque-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#071426] text-[#F5F8FF]">
      <Navbar />

      <main className="civic-container flex-1 space-y-6 py-8 pb-safe">
        {/* Header */}
        <div className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#263C56] bg-gradient-to-r from-[#0B1F36] via-[#10243D] to-[#0E2E3E] p-5 text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:flex-row sm:items-center sm:p-6">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1769FF] via-[#63D8E8] to-[#16A67A]" />
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#3D8BFF]/35 bg-[#1769FF]/15 px-3 py-1 text-xs font-semibold text-[#63D8E8]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#13B8A6] animate-pulse" />
              Live Municipal Accountability
            </div>
            <h1 className="mt-2 text-[clamp(1.4rem,3vw,1.875rem)] font-bold leading-tight tracking-tight text-[#F5F8FF]">
              Ward Accountability &amp; Sanitation Analytics
            </h1>
            <p className="mt-1 text-sm text-[#A5B4C8]">
              Real-time public transparency across all wards, resolution
              timelines, and repeat sanitation hotspots.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={handleExportCsv}
            disabled={filteredIssues.length === 0}
            className="min-h-[44px] w-full shrink-0 sm:w-auto"
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV ({filteredIssues.length})
          </Button>
        </div>

        {/* Interactive Filters */}
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
            <Filter className="h-3.5 w-3.5 text-[#63D8E8]" />
            Filter Real Firestore Records
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              aria-label="Filter by ward"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-xs text-[#F5F8FF]"
            >
              <option value="all">All Wards</option>
              {wards.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-xs text-[#F5F8FF]"
            >
              <option value="all">All Categories</option>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-xs text-[#F5F8FF]"
            >
              <option value="all">All Priorities</option>
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-xs text-[#F5F8FF]"
            >
              <option value="all">All Statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by date range"
              value={dateRange}
              onChange={(e) =>
                setDateRange(e.target.value as "all" | "7d" | "30d" | "90d")
              }
              className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-xs text-[#F5F8FF]"
            >
              <option value="all">All Time</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
          </div>
        </Card>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#A5B4C8]">
              <span>Total Reported</span>
              <Activity className="h-4 w-4 text-[#3D8BFF]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#F5F8FF]">
              {metrics.totalReported}
            </p>
            <p className="mt-1 text-xs text-[#A5B4C8]">All logged complaints</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#A5B4C8]">
              <span>Total Verified</span>
              <CheckCircle2 className="h-4 w-4 text-[#16A67A]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#34D399]">
              {metrics.totalVerified}
            </p>
            <p className="mt-1 text-xs text-[#A5B4C8]">
              Coordinator-verified cleanups
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#A5B4C8]">
              <span>Currently Open</span>
              <AlertTriangle className="h-4 w-4 text-[#E6B65C]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#E6B65C]">
              {metrics.currentlyOpen}
            </p>
            <p className="mt-1 text-xs text-[#A5B4C8]">
              Active or awaiting review
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#A5B4C8]">
              <span>Avg Resolution Time</span>
              <Clock className="h-4 w-4 text-[#63D8E8]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#63D8E8]">
              {metrics.avgResolutionHours !== null
                ? `${metrics.avgResolutionHours}h`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-[#A5B4C8]">Mean time to verify</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#A5B4C8]">
              <span>Median Resolution</span>
              <TrendingUp className="h-4 w-4 text-[#13B8A6]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#F5F8FF]">
              {metrics.medianResolutionHours !== null
                ? `${metrics.medianResolutionHours}h`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-[#A5B4C8]">
              50th percentile duration
            </p>
          </Card>
        </div>

        {/* Charts Row 1: Ward Distribution & Category Distribution */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-[#F5F8FF]">
              Ward-Wise Issue Distribution
            </h2>
            <p className="mb-4 text-xs text-[#A5B4C8]">
              Open vs. verified issues per municipal ward
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.wardDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#263C56" />
                  <XAxis
                    dataKey="shortWard"
                    tick={{ fontSize: 12, fill: "#A5B4C8" }}
                    axisLine={{ stroke: "#263C56" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#A5B4C8" }}
                    axisLine={{ stroke: "#263C56" }}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ color: "#A5B4C8", fontSize: "12px" }} />
                  <Bar
                    dataKey="open"
                    name="Open"
                    stackId="a"
                    fill="#E6B65C"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="resolved"
                    name="Completed"
                    stackId="a"
                    fill="#16A67A"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-[#F5F8FF]">
              Category-Wise Issue Distribution
            </h2>
            <p className="mb-4 text-xs text-[#A5B4C8]">
              Breakdown of sanitation complaints by type
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.categoryDistribution}
                  layout="vertical"
                  margin={{ left: 0, right: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#263C56" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#A5B4C8" }}
                    axisLine={{ stroke: "#263C56" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={108}
                    tick={{ fontSize: 11, fill: "#A5B4C8" }}
                    axisLine={{ stroke: "#263C56" }}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar
                    dataKey="count"
                    name="Issues"
                    fill="#3D8BFF"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Resolution Trends */}
        <Card className="p-5">
          <h2 className="text-base font-semibold text-[#F5F8FF]">
            Resolution Trends
          </h2>
          <p className="mb-4 text-xs text-[#A5B4C8]">
            Daily reported complaints vs. verified cleanups
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.resolutionTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#263C56" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12, fill: "#A5B4C8" }}
                  axisLine={{ stroke: "#263C56" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#A5B4C8" }}
                  axisLine={{ stroke: "#263C56" }}
                />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ color: "#A5B4C8", fontSize: "12px" }} />
                <Area
                  type="monotone"
                  dataKey="reported"
                  name="Submitted"
                  stroke="#3D8BFF"
                  fill="#1769FF"
                  fillOpacity={0.25}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Completed"
                  stroke="#13B8A6"
                  fill="#13B8A6"
                  fillOpacity={0.28}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Repeat Sanitation Hotspots */}
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-[#E6B65C]" />
                <h2 className="text-base font-semibold text-[#F5F8FF]">
                  Repeat Sanitation Hotspots
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#A5B4C8]">
                Clusters grouped by geographic proximity (~250m) and category.
                Multiple reports for one hotspot are tracked separately from
                independent resolved problems.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {metrics.hotspots.length === 0 ? (
              <p className="col-span-full text-sm text-[#A5B4C8]">
                Insufficient data to detect recurring hotspots for the selected filters.
              </p>
            ) : (
              metrics.hotspots.map((spot) => (
                <div
                  key={spot.id}
                  className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#F5F8FF]">
                        {spot.areaLabel}
                      </p>
                      <p className="text-xs text-[#A5B4C8]">
                        {spot.ward} &bull; {spot.categoryLabel}
                      </p>
                    </div>
                    <span className="inline-flex items-center rounded-full border border-red-400/40 bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-300">
                      {spot.reportCount}{" "}
                      {spot.reportCount === 1 ? "report" : "reports"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#A5B4C8]">
                    <span>
                      Open: <strong className="text-[#E6B65C]">{spot.openCount}</strong>
                    </span>
                    <span>
                      Completed:{" "}
                      <strong className="text-[#34D399]">
                        {spot.resolvedCount}
                      </strong>
                    </span>
                    <span>
                      Upvotes:{" "}
                      <strong className="text-[#F5F8FF]">{spot.totalUpvotes}</strong>
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Interactive Map Visualization */}
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#63D8E8]" />
            <div>
              <h2 className="text-base font-semibold text-[#F5F8FF]">
                Live Ward Sanitation Map
              </h2>
              <p className="text-xs text-[#A5B4C8]">
                Filter by ward, category, and status. Click any marker for
                issue details.
              </p>
            </div>
          </div>
          <SanitationMap
            issues={filteredIssues}
            heightClass="h-[300px] sm:h-[420px]"
            showFilters={true}
          />
        </Card>
      </main>

      <Footer />
    </div>
  );
}
