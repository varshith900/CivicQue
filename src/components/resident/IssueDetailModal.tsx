"use client";

import React, { useEffect } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  ThumbsUp,
  UserCheck,
  X,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  SanitationIssue,
} from "@/types/civic";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { IssueImage } from "@/components/ui/IssueImage";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/StateFeedback";

interface IssueDetailModalProps {
  issue: SanitationIssue | null;
  onClose: () => void;
  onToggleUpvote?: (issueId: string) => void;
  isUpvoting?: boolean;
}

function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function IssueDetailModal({
  issue,
  onClose,
  onToggleUpvote,
  isUpvoting = false,
}: IssueDetailModalProps) {
  useEffect(() => {
    if (!issue) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [issue, onClose]);

  if (!issue) return null;

  const sortedHistory = [...(issue.activityHistory ?? [])].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-detail-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-200/80 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {issue.id}
              </span>
              <StatusBadge status={issue.status} />
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-[#166534]">
                {CATEGORY_LABELS[issue.category]}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                Priority: {PRIORITY_LABELS[issue.priority]}
              </span>
            </div>
            <h2
              id="issue-detail-title"
              className="text-lg font-bold text-slate-900 sm:text-xl"
            >
              {issue.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close issue details"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Description & Location */}
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-slate-700">
              {issue.description}
            </p>
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs text-slate-600 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                <div>
                  <p className="font-semibold text-slate-800">{issue.ward}</p>
                  <p>{issue.address}</p>
                  {issue.landmark && (
                    <p className="text-slate-500">Landmark: {issue.landmark}</p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>Submitted: {formatDateTime(issue.createdAt)}</span>
                </div>
                {(issue.assignedToName || issue.assignedTo) && (
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 shrink-0 text-sky-600" />
                    <span>
                      Assigned to:{" "}
                      <strong className="text-slate-800">
                        {issue.assignedToName || issue.assignedTo}
                      </strong>
                      {issue.assignedAt
                        ? ` (${formatDateTime(issue.assignedAt)})`
                        : ""}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Rejection Reason */}
          {issue.rejectionReason && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Verification Rejected</p>
                <p className="mt-0.5 text-rose-800">{issue.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Coordinator / AI Verification Result */}
          {(issue.aiVerification || issue.status === "resolved") && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Verification & Resolution</span>
              </div>
              {issue.aiVerification ? (
                <div className="mt-2 space-y-1 text-xs text-emerald-900">
                  <p>
                    <strong>Assessment:</strong>{" "}
                    {issue.aiVerification.recommendation} (
                    {Math.round(issue.aiVerification.confidence_score * 100)}%
                    confidence)
                  </p>
                  {issue.aiVerification.after_image_condition && (
                    <p>
                      <strong>After Condition:</strong>{" "}
                      {issue.aiVerification.after_image_condition}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-xs text-emerald-800">
                  Verified and closed
                  {issue.closedAt ? ` on ${formatDateTime(issue.closedAt)}` : "."}
                </p>
              )}
            </div>
          )}

          {/* Before & After Photos */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Before Cleanup
              </p>
              {issue.beforePhotoUrl ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <IssueImage
                    src={issue.beforePhotoUrl}
                    alt={`Before cleanup: ${issue.title}`}
                    className="h-48 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                  No before photo attached
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Completion Proof
              </p>
              {issue.afterPhotoUrl ? (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <IssueImage
                      src={issue.afterPhotoUrl}
                      alt={`Completion proof: ${issue.title}`}
                      className="h-48 w-full object-cover"
                    />
                  </div>
                  {issue.completionNote && (
                    <p className="text-xs text-slate-600">
                      <strong>Worker Note:</strong> {issue.completionNote}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                  Cleanup proof not submitted yet
                </div>
              )}
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Activity Timeline
            </h3>
            {sortedHistory.length === 0 ? (
              <EmptyState
                title="No activity events recorded"
                message="Timeline updates will appear here as the issue progresses."
              />
            ) : (
              <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                {sortedHistory.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[25px] top-1 flex h-3 w-3 items-center justify-center rounded-full border-2 border-white bg-[#166534]" />
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm font-medium text-slate-900">
                        {event.action}
                      </p>
                      <span className="flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(event.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">By {event.actor}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-[#166534]" />
            <span>Last updated {formatDateTime(issue.updatedAt)}</span>
          </div>
          <div className="flex items-center gap-2">
            {onToggleUpvote && (
              <Button
                variant={issue.upvotedByCurrentUser ? "primary" : "outline"}
                size="sm"
                disabled={isUpvoting}
                onClick={() => onToggleUpvote(issue.id)}
                leftIcon={<ThumbsUp className="h-3.5 w-3.5" />}
              >
                {isUpvoting ? "Updating..." : `Upvote (${issue.upvotes})`}
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
