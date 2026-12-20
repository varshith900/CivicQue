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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#040B16]/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-detail-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-[#263C56] bg-[#10243D] text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:max-h-[90vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#263C56] bg-[#0B1F36] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#152C48] px-2 py-0.5 font-mono text-xs font-semibold text-[#63D8E8]">
                {issue.id}
              </span>
              <StatusBadge status={issue.status} />
              <span className="rounded-md border border-[#3D8BFF]/35 bg-[#1769FF]/15 px-2 py-0.5 text-xs font-medium text-[#63D8E8]">
                {CATEGORY_LABELS[issue.category]}
              </span>
              <span className="rounded-md border border-[#263C56] bg-[#10243D] px-2 py-0.5 text-xs font-medium text-[#A5B4C8]">
                Priority: {PRIORITY_LABELS[issue.priority]}
              </span>
            </div>
            <h2
              id="issue-detail-title"
              className="text-lg font-bold text-[#F5F8FF] sm:text-xl"
            >
              {issue.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close issue details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#A5B4C8] transition-colors hover:bg-[#152C48] hover:text-[#F5F8FF] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-6">
          {/* Description & Location */}
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[#A5B4C8]">
              {issue.description}
            </p>
            <div className="grid gap-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4 text-xs text-[#A5B4C8] sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#13B8A6]" />
                <div>
                  <p className="font-semibold text-[#F5F8FF]">{issue.ward}</p>
                  <p>{issue.address}</p>
                  {issue.landmark && (
                    <p className="text-[#A5B4C8]/80">
                      Landmark: {issue.landmark}
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-[#A5B4C8]" />
                  <span>Submitted: {formatDateTime(issue.createdAt)}</span>
                </div>
                {(issue.assignedToName || issue.assignedTo) && (
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 shrink-0 text-[#63D8E8]" />
                    <span>
                      Assigned to:{" "}
                      <strong className="text-[#F5F8FF]">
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
            <div className="flex items-start gap-3 rounded-xl border border-red-400/40 bg-red-500/15 p-4 text-sm text-red-200">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              <div>
                <p className="font-semibold">Verification Rejected</p>
                <p className="mt-0.5 text-red-200/90">{issue.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Coordinator / AI Verification Result */}
          {(issue.aiVerification || issue.status === "resolved") && (
            <div className="rounded-xl border border-[#16A67A]/40 bg-[#16A67A]/15 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#34D399]">
                <ShieldCheck className="h-4 w-4 text-[#16A67A]" />
                <span>Verification &amp; Resolution</span>
              </div>
              {issue.aiVerification ? (
                <div className="mt-2 space-y-1 text-xs text-[#F5F8FF]/90">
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
                <p className="mt-1 text-xs text-[#34D399]">
                  Verified and closed
                  {issue.closedAt ? ` on ${formatDateTime(issue.closedAt)}` : "."}
                </p>
              )}
            </div>
          )}

          {/* Before & After Photos */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
                Before Cleanup
              </p>
              {issue.beforePhotoUrl ? (
                <div className="overflow-hidden rounded-xl border border-[#263C56] bg-[#0B1F36]">
                  <IssueImage
                    src={issue.beforePhotoUrl}
                    alt={`Before cleanup: ${issue.title}`}
                    className="h-48 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#263C56] bg-[#0B1F36] text-xs text-[#A5B4C8]">
                  No before photo attached
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
                Completion Proof
              </p>
              {issue.afterPhotoUrl ? (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-xl border border-[#263C56] bg-[#0B1F36]">
                    <IssueImage
                      src={issue.afterPhotoUrl}
                      alt={`Completion proof: ${issue.title}`}
                      className="h-48 w-full object-cover"
                    />
                  </div>
                  {issue.completionNote && (
                    <p className="text-xs text-[#A5B4C8]">
                      <strong className="text-[#F5F8FF]">Worker Note:</strong>{" "}
                      {issue.completionNote}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#263C56] bg-[#0B1F36] text-xs text-[#A5B4C8]">
                  Cleanup proof not submitted yet
                </div>
              )}
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F5F8FF]">
              Activity Timeline
            </h3>
            {sortedHistory.length === 0 ? (
              <EmptyState
                title="No activity recorded"
                message="Timeline updates will appear here as the issue progresses."
              />
            ) : (
              <ol className="relative space-y-4 border-l border-[#263C56] pl-5">
                {sortedHistory.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[25px] top-1 flex h-3 w-3 items-center justify-center rounded-full border-2 border-[#10243D] bg-[#13B8A6]" />
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm font-medium text-[#F5F8FF]">
                        {event.action}
                      </p>
                      <span className="flex items-center gap-1 text-xs text-[#A5B4C8]">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(event.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C8]">By {event.actor}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-2.5 border-t border-[#263C56] bg-[#0B1F36] px-4 py-3 pb-safe sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-2 text-xs text-[#A5B4C8]">
            <CheckCircle2 className="h-4 w-4 text-[#16A67A]" />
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
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
