"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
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
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card } from "@/components/ui/Card";

const SanitationMap = dynamic(
  () => import("@/components/map/SanitationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-96 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500">
        Loading interactive map...
      </div>
    ),
  }
);

export default function WardAnalyticsPage() {
  const { issues } = useCivic();

  const metrics = useMemo(
    () => computeAccountabilityMetrics(issues),
    [issues]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Live Municipal Accountability
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Ward Accountability &amp; Sanitation Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Real-time public transparency across all wards, resolution
            timelines, and repeat sanitation hotspots.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Reported</span>
              <Activity className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
              {metrics.totalReported}
            </p>
            <p className="mt-1 text-xs text-slate-500">All logged complaints</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Verified</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
              {metrics.totalVerified}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Coordinator-verified cleanups
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Currently Open</span>
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-700">
              {metrics.currentlyOpen}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Active or awaiting review
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Avg Resolution Time</span>
              <Clock className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {metrics.avgResolutionHours !== null
                ? `${metrics.avgResolutionHours}h`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">Mean time to verify</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Median Resolution</span>
              <TrendingUp className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {metrics.medianResolutionHours !== null
                ? `${metrics.medianResolutionHours}h`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              50th percentile duration
            </p>
          </Card>
        </div>

        {/* Charts Row 1: Ward Distribution & Category Distribution */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Ward-Wise Issue Distribution
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Open vs. verified issues per municipal ward
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.wardDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="shortWard" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="open"
                    name="Open"
                    stackId="a"
                    fill="#d97706"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="resolved"
                    name="Verified"
                    stackId="a"
                    fill="#166534"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Category-Wise Issue Distribution
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Breakdown of sanitation complaints by type
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.categoryDistribution}
                  layout="vertical"
                  margin={{ left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={145}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Issues"
                    fill="#0284c7"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Resolution Trends */}
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">
            Resolution Trends
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Daily reported complaints vs. verified cleanups
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.resolutionTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="reported"
                  name="Reported"
                  stroke="#d97706"
                  fill="#fef3c7"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Verified"
                  stroke="#166534"
                  fill="#dcfce7"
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
                <Flame className="h-5 w-5 text-rose-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Repeat Sanitation Hotspots
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Clusters grouped by geographic proximity (~250m) and category.
                Multiple reports for one hotspot are tracked separately from
                independent resolved problems.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {metrics.hotspots.map((spot) => (
              <div
                key={spot.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {spot.areaLabel}
                    </p>
                    <p className="text-xs text-slate-500">
                      {spot.ward} &bull; {spot.categoryLabel}
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                    {spot.reportCount}{" "}
                    {spot.reportCount === 1 ? "report" : "reports"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span>
                    Open: <strong className="text-amber-700">{spot.openCount}</strong>
                  </span>
                  <span>
                    Verified:{" "}
                    <strong className="text-emerald-700">
                      {spot.resolvedCount}
                    </strong>
                  </span>
                  <span>
                    Upvotes:{" "}
                    <strong className="text-slate-900">{spot.totalUpvotes}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Interactive Map Visualization */}
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#166534]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Live Ward Sanitation Map
              </h2>
              <p className="text-xs text-slate-500">
                Filter by ward, category, and status. Click any marker for
                issue details.
              </p>
            </div>
          </div>
          <SanitationMap
            issues={issues}
            heightClass="h-[420px]"
            showFilters={true}
          />
        </Card>
      </main>

      <Footer />
    </div>
  );
}
