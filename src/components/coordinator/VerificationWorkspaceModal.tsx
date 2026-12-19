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
import {
  CATEGORY_LABELS,
  SanitationIssue,
} from "@/types/civic";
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-workspace-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-6 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-200/80 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {issue.id}
              </span>
              <StatusBadge status={issue.status} />
              <PriorityBadge priority={issue.priority} />
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-[#166534]">
                {CATEGORY_LABELS[issue.category]}
              </span>
            </div>
            <h2
              id="verification-workspace-title"
              className="text-lg font-bold text-slate-900"
            >
              {issue.title}
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-[#166534]" />
              {issue.ward} — {issue.address}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification workspace"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Before & After Comparison */}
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
                    className="h-56 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                  No before photo
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                After Cleanup (Worker Proof)
              </p>
              {issue.afterPhotoUrl ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <IssueImage
                    src={issue.afterPhotoUrl}
                    alt={`After cleanup: ${issue.title}`}
                    className="h-56 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                  No completion proof uploaded yet
                </div>
              )}
            </div>
          </div>

          {/* Worker Completion Notes */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Worker Completion Notes
            </p>
            <p className="mt-1 text-slate-800">
              {issue.completionNote || "No completion notes provided."}
            </p>
            {issue.proofSubmittedAt && (
              <p className="mt-1 text-xs text-slate-500">
                Submitted: {formatDateTime(issue.proofSubmittedAt)}
              </p>
            )}
          </div>

          {/* Advisory AI Verification */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <ShieldCheck className="h-4 w-4 text-[#166534]" />
              <span>AI Verification (Advisory Only — Coordinator Decides)</span>
            </div>
            <AiVerificationPanel issue={issue} />
          </div>

          {/* Rejection Reason Input */}
          {canVerify && showRejectBox && (
            <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-4">
              <label
                htmlFor="reject-reason-input"
                className="block text-xs font-semibold text-rose-900"
              >
                Rejection Reason (required)
              </label>
              <textarea
                id="reject-reason-input"
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain what still needs to be cleaned or why the proof is insufficient..."
                className="w-full rounded-lg border border-rose-300 bg-white p-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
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
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Previous Rejection Reason</p>
                <p className="mt-0.5">{issue.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Complete Activity Timeline */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Complete Activity Timeline
            </h3>
            {sortedHistory.length === 0 ? (
              <EmptyState
                title="No activity recorded"
                message="Audit events will appear here."
              />
            ) : (
              <ol className="relative space-y-3 border-l border-slate-200 pl-5">
                {sortedHistory.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[25px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#166534]" />
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm font-medium text-slate-900">
                        {ev.action}
                      </p>
                      <span className="flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">By {ev.actor}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          {canVerify && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowRejectBox(true)}
                leftIcon={<XCircle className="h-4 w-4 text-rose-600" />}
              >
                Reject Proof
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onApprove(issue.id);
                  onClose();
                }}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Approve & Resolve
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
