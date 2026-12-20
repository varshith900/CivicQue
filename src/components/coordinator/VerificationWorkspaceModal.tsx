"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { CATEGORY_LABELS, SanitationIssue } from "@/types/civic";
import { PriorityBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { IssueImage } from "@/components/ui/IssueImage";
import { Button } from "@/components/ui/Button";
import { AiVerificationPanel } from "@/components/dashboard/AiVerificationPanel";
import { EmptyState } from "@/components/ui/StateFeedback";

interface VerificationWorkspaceModalProps {
  issue: SanitationIssue | null;
  onClose: () => void;
  onApprove: (issueId: string) => void;
  onReject: (issueId: string, reason: string) => void;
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

export function VerificationWorkspaceModal({
  issue,
  onClose,
  onApprove,
  onReject,
}: VerificationWorkspaceModalProps) {
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);

  if (!issue) return null;

  const sortedHistory = [...(issue.activityHistory ?? [])].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp)
  );

  const canVerify = issue.status === "pending_verification";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#040B16]/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-workspace-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-[#263C56] bg-[#10243D] text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:max-h-[92vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#263C56] bg-[#0B1F36] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#152C48] px-2 py-0.5 font-mono text-xs font-semibold text-[#63D8E8]">
                {issue.id}
              </span>
              <StatusBadge status={issue.status} />
              <PriorityBadge priority={issue.priority} />
              <span className="rounded-md border border-[#3D8BFF]/35 bg-[#1769FF]/15 px-2 py-0.5 text-xs font-medium text-[#63D8E8]">
                {CATEGORY_LABELS[issue.category]}
              </span>
            </div>
            <h2
              id="verification-workspace-title"
              className="text-lg font-bold text-[#F5F8FF]"
            >
              {issue.title}
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-[#A5B4C8]">
              <MapPin className="h-3.5 w-3.5 text-[#13B8A6]" />
              {issue.ward} — {issue.address}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification workspace"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-6">
          {/* Before & After Comparison */}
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
                    className="h-56 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-[#263C56] bg-[#0B1F36] text-xs text-[#A5B4C8]">
                  No before photo
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
                After Cleanup (Worker Proof)
              </p>
              {issue.afterPhotoUrl ? (
                <div className="overflow-hidden rounded-xl border border-[#263C56] bg-[#0B1F36]">
                  <IssueImage
                    src={issue.afterPhotoUrl}
                    alt={`After cleanup: ${issue.title}`}
                    className="h-56 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-[#263C56] bg-[#0B1F36] text-xs text-[#A5B4C8]">
                  No completion proof uploaded yet
                </div>
              )}
            </div>
          </div>

          {/* Worker Completion Notes */}
          <div className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
              Worker Completion Notes
            </p>
            <p className="mt-1 text-[#F5F8FF]">
              {issue.completionNote || "No completion notes provided."}
            </p>
            {issue.proofSubmittedAt && (
              <p className="mt-1 text-xs text-[#A5B4C8]">
                Submitted: {formatDateTime(issue.proofSubmittedAt)}
              </p>
            )}
          </div>

          {/* Advisory AI Verification */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
              <ShieldCheck className="h-4 w-4 text-[#63D8E8]" />
              <span>AI Verification (Advisory Only — Coordinator Decides)</span>
            </div>
            <AiVerificationPanel issue={issue} />
          </div>

          {/* Rejection Reason Input */}
          {canVerify && showRejectBox && (
            <div className="space-y-2 rounded-xl border border-red-400/40 bg-red-500/10 p-4">
              <label
                htmlFor="reject-reason-input"
                className="block text-xs font-semibold text-red-200"
              >
                Rejection Reason (required)
              </label>
              <textarea
                id="reject-reason-input"
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain what still needs to be cleaned or why the proof is insufficient..."
                className="w-full rounded-xl border border-red-400/40 bg-[#0B1F36] p-2.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:outline-none focus:ring-2 focus:ring-red-400"
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowRejectBox(false);
                    setRejectReason("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={!rejectReason.trim()}
                  onClick={() => {
                    onReject(issue.id, rejectReason.trim());
                    setShowRejectBox(false);
                    setRejectReason("");
                    onClose();
                  }}
                >
                  Confirm Rejection
                </Button>
              </div>
            </div>
          )}

          {issue.rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-500/15 p-3.5 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div>
                <p className="font-semibold">Previous Rejection Reason</p>
                <p className="mt-0.5">{issue.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Complete Activity Timeline */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F5F8FF]">
              Complete Activity Timeline
            </h3>
            {sortedHistory.length === 0 ? (
              <EmptyState
                title="No activity recorded"
                message="Audit events will appear here."
              />
            ) : (
              <ol className="relative space-y-3 border-l border-[#263C56] pl-5">
                {sortedHistory.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[25px] top-1 h-3 w-3 rounded-full border-2 border-[#10243D] bg-[#13B8A6]" />
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm font-medium text-[#F5F8FF]">
                        {ev.action}
                      </p>
                      <span className="flex items-center gap-1 text-xs text-[#A5B4C8]">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C8]">By {ev.actor}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#263C56] bg-[#0B1F36] px-4 py-3 pb-safe sm:px-6 sm:py-3.5">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {canVerify && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="border-red-400/40 text-red-300 hover:bg-red-500/15"
                onClick={() => setShowRejectBox(true)}
                leftIcon={<XCircle className="h-4 w-4 text-red-400" />}
              >
                Reject Proof
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onApprove(issue.id);
                  onClose();
                }}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Approve &amp; Resolve
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
