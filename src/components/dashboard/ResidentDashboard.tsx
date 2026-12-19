"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Activity,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Filter,
  MapPin,
  Plus,
  Search,
  ThumbsUp,
} from "lucide-react";
import { useCivic } from "@/context/CivicContext";
import { filterResidentIssues } from "@/lib/auth/identity";
import { CATEGORY_LABELS, SanitationIssue } from "@/types/civic";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/StateFeedback";
import { IssueImage } from "@/components/ui/IssueImage";
import { IssueDetailModal } from "@/components/resident/IssueDetailModal";
import { NotificationCentre } from "@/components/resident/NotificationCentre";

const SanitationMap = dynamic(
  () => import("@/components/map/SanitationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
    ),
  }
);

type FeedFilter = "all" | "nearby" | "open" | "in_progress" | "resolved";

const PAGE_SIZE = 6;

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ResidentDashboard() {
  const {
    currentUser,
    isAuthLoading,
    issues,
    isIssuesLoading,
    issuesError,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    toggleUpvote,
    upvotingIssueIds,
    addToast,
  } = useCivic();

  const [searchQuery, setSearchQuery] = useState("");
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);

  const displayFirstName =
    currentUser?.fullName?.trim().split(/\s+/)[0] || "Resident";

  const myReports = useMemo(
    () => filterResidentIssues(issues, currentUser?.id),
    [issues, currentUser?.id]
  );

  const openCount = useMemo(
    () =>
      myReports.filter(
        (i) => i.status === "reported" || i.status === "assigned"
      ).length,
    [myReports]
  );

  const inProgressCount = useMemo(
    () =>
      myReports.filter(
        (i) =>
          i.status === "in_progress" || i.status === "pending_verification"
      ).length,
    [myReports]
  );

  const resolvedCount = useMemo(
    () => myReports.filter((i) => i.status === "resolved").length,
    [myReports]
  );

  const filteredFeed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (feedFilter === "nearby" && currentUser?.wardName) {
        if (issue.ward !== currentUser.wardName) return false;
      } else if (feedFilter === "open") {
        if (issue.status !== "reported" && issue.status !== "assigned")
          return false;
      } else if (feedFilter === "in_progress") {
        if (
          issue.status !== "in_progress" &&
          issue.status !== "pending_verification"
        )
          return false;
      } else if (feedFilter === "resolved") {
        if (issue.status !== "resolved") return false;
      }

      if (!q) return true;
      return (
        issue.title.toLowerCase().includes(q) ||
        issue.description.toLowerCase().includes(q) ||
        issue.address.toLowerCase().includes(q) ||
        issue.ward.toLowerCase().includes(q) ||
        CATEGORY_LABELS[issue.category].toLowerCase().includes(q)
      );
    });
  }, [issues, feedFilter, searchQuery, currentUser]);

  const paginatedFeed = useMemo(
    () => filteredFeed.slice(0, visibleCount),
    [filteredFeed, visibleCount]
  );

  const selectedIssue: SanitationIssue | null = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId]
  );

  const handleSelectIssueFromNotification = (issueId: string) => {
    const found = issues.find((i) => i.id === issueId);
    if (found) {
      setSelectedIssueId(issueId);
    } else {
      addToast({
        title: "Issue not in current feed",
        description: `Reference ${issueId} could not be found in loaded records.`,
        variant: "info",
      });
    }
  };

  if (isAuthLoading) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            Sign in required
          </h2>
          <p className="max-w-md text-sm text-slate-600">
            Please sign in with your CivicQue account to view your submitted
            sanitation reports and track their resolution.
          </p>
          <Link href="/login">
            <Button variant="primary">Sign In</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const filterTabs: { id: FeedFilter; label: string }[] = [
    { id: "all", label: "All Issues" },
    { id: "nearby", label: currentUser.wardName ? `My Ward (${currentUser.wardName})` : "Nearby" },
    { id: "open", label: "Open" },
    { id: "in_progress", label: "In Progress" },
    { id: "resolved", label: "Resolved" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              Citizen Portal
            </span>
            {currentUser.wardName && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                <MapPin className="h-3 w-3 text-emerald-400" />
                {currentUser.wardName}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Welcome back, {displayFirstName}
          </h1>
          <p className="text-sm text-slate-300">
            Track your sanitation reports, follow ward progress, and support
            neighbourhood priorities.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          <NotificationCentre
            notifications={notifications}
            onMarkRead={markNotificationRead}
            onMarkAllRead={markAllNotificationsRead}
            onSelectIssue={handleSelectIssueFromNotification}
          />
          <Link href="/report">
            <Button
              variant="primary"
              size="lg"
              leftIcon={<Plus className="h-5 w-5" />}
            >
              Report Issue
            </Button>
          </Link>
        </div>
      </div>

      {/* Complaint Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Total Submitted
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
                {myReports.length}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-[#166534]">
              <FileText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Open
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-amber-600">
                {openCount}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                In Progress
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-sky-600">
                {inProgressCount}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Activity className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Resolved
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-[#10B981]">
                {resolvedCount}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Link href="/report">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus className="h-4 w-4 text-[#166534]" />}
          >
            New Sanitation Report
          </Button>
        </Link>
        <Link href="/analytics">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<BarChart3 className="h-4 w-4 text-[#166534]" />}
          >
            Ward Analytics
          </Button>
        </Link>
        <a href="#my-reports">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<FileText className="h-4 w-4 text-slate-500" />}
          >
            My Reports ({myReports.length})
          </Button>
        </a>
        <a href="#neighbourhood-feed">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Filter className="h-4 w-4 text-slate-500" />}
          >
            Neighbourhood Feed ({issues.length})
          </Button>
        </a>
      </div>

      {/* Map + Recent Personal Reports */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Nearby Sanitation Map</CardTitle>
            <CardDescription>
              Click any pin to view issue status and street location.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isIssuesLoading ? (
              <div className="h-80 w-full animate-pulse rounded-xl bg-slate-100" />
            ) : (
              <SanitationMap issues={filteredFeed} heightClass="h-80" />
            )}
          </CardContent>
        </Card>

        <Card id="my-reports" className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Your Recent Reports</CardTitle>
            <CardDescription>
              Select any report to view its full tracking timeline.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isIssuesLoading ? (
              <div className="space-y-3">
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : myReports.length === 0 ? (
              <EmptyState
                title="No reports yet"
                message="Submit your first sanitation report to help keep your ward clean."
              />
            ) : (
              myReports.slice(0, 5).map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => setSelectedIssueId(issue.id)}
                  className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/30"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {issue.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {issue.id} • {CATEGORY_LABELS[issue.category]}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatShortDate(issue.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={issue.status} />
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Neighbourhood Activity Feed */}
      <Card id="neighbourhood-feed">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Neighbourhood Activity Feed</CardTitle>
              <CardDescription>
                Follow sanitation issues in your community and upvote priorities.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="Search street, ward, category..."
                aria-label="Search neighbourhood issues"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#166534]"
              />
            </div>
          </div>

          {/* Filter Pills */}
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter neighbourhood issues"
          >
            {filterTabs.map((tab) => {
              const active = feedFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setFeedFilter(tab.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#166534] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent>
          {isIssuesLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
            </div>
          ) : issuesError ? (
            <EmptyState
              title="Unable to load neighbourhood issues"
              message={issuesError}
            />
          ) : paginatedFeed.length === 0 ? (
            <EmptyState
              title="No matching issues"
              message="Try adjusting your filter or search query."
            />
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                {paginatedFeed.map((issue) => (
                  <article
                    key={issue.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md"
                  >
                    {issue.beforePhotoUrl && (
                      <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                        <IssueImage
                          src={issue.beforePhotoUrl}
                          alt={issue.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}

                    <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-[#166534]">
                            {CATEGORY_LABELS[issue.category]}
                          </span>
                          <StatusBadge status={issue.status} />
                        </div>

                        <h3 className="text-base font-semibold text-slate-900">
                          {issue.title}
                        </h3>

                        <p className="line-clamp-2 text-sm text-slate-600">
                          {issue.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                            {issue.ward}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {formatShortDate(issue.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedIssueId(issue.id)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Details
                        </Button>

                        <Button
                          variant={
                            issue.upvotedByCurrentUser ? "primary" : "outline"
                          }
                          size="sm"
                          disabled={Boolean(upvotingIssueIds[issue.id])}
                          onClick={() => toggleUpvote(issue.id)}
                          leftIcon={<ThumbsUp className="h-3.5 w-3.5" />}
                        >
                          {upvotingIssueIds[issue.id]
                            ? "Updating..."
                            : `Upvote (${issue.upvotes})`}
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {visibleCount < filteredFeed.length && (
                <div className="flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  >
                    Load more ({filteredFeed.length - visibleCount} remaining)
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Issue Tracking Modal */}
      <IssueDetailModal
        issue={selectedIssue}
        onClose={() => setSelectedIssueId(null)}
        onToggleUpvote={toggleUpvote}
        isUpvoting={
          selectedIssue ? Boolean(upvotingIssueIds[selectedIssue.id]) : false
        }
      />
    </div>
  );
}
