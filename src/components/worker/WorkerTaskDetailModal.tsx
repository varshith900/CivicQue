"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Play,
  Send,
  X,
} from "lucide-react";
import { CATEGORY_LABELS, SanitationIssue } from "@/types/civic";
import { PriorityBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { IssueImage } from "@/components/ui/IssueImage";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/StateFeedback";
import {
  clearWorkerTaskDraft,
  detectTaskConflict,
  loadWorkerTaskDraft,
  saveWorkerTaskDraft,
} from "@/lib/worker/operations";

interface WorkerTaskDetailModalProps {
  task: SanitationIssue | null;
  workerId: string;
  workerName: string;
  isOffline: boolean;
  onClose: () => void;
  onStartWork: (issueId: string) => void;
  onUploadAfterPhoto: (
    issueId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => void;
  onSubmitProof: (issueId: string, afterPhotoUrl: string, note: string) => void;
  afterPhotoUrl?: string;
  uploadProgress?: number;
  isUploading?: boolean;
  uploadError?: string;
}

const CHECKLIST_ITEMS = [
  { id: "cleared", label: "Waste / litter completely cleared from site" },
  { id: "bagged", label: "Waste bagged or transferred to collection bin" },
  { id: "sanitized", label: "Immediate surroundings swept and safe" },
];

function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function WorkerTaskDetailModal({
  task,
  workerId,
  isOffline,
  onClose,
  onStartWork,
  onUploadAfterPhoto,
  onSubmitProof,
  afterPhotoUrl,
  uploadProgress = 0,
  isUploading = false,
  uploadError,
}: WorkerTaskDetailModalProps) {
  const savedDraft = task ? loadWorkerTaskDraft(workerId, task.id) : null;

  const [notes, setNotes] = useState(savedDraft?.notes ?? "");
  const [checklist, setChecklist] = useState<Record<string, boolean>>(
    savedDraft?.checklist ?? {}
  );
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(
    savedDraft?.savedAt ?? null
  );

  if (!task) return null;

  const hasCoords =
    Number.isFinite(task.latitude) &&
    Number.isFinite(task.longitude) &&
    (task.latitude !== 0 || task.longitude !== 0);

  const directionsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${task.latitude},${task.longitude}`
    : null;

  const hasConflict =
    savedDraft !== null &&
    detectTaskConflict(savedDraft.baseUpdatedAt, task);

  const resolvedPhoto = afterPhotoUrl || task.afterPhotoUrl || "";
  const canStart = task.status === "assigned";
  const canSubmitProof = task.status === "in_progress";
  const isLocked =
    task.status === "pending_verification" || task.status === "resolved";

  const handleSaveDraft = () => {
    const now = new Date().toISOString();
    saveWorkerTaskDraft(workerId, task.id, {
      notes,
      checklist,
      baseUpdatedAt: task.updatedAt,
      savedAt: now,
    });
    setDraftSavedAt(now);
  };

  const handleSubmit = () => {
    if (!resolvedPhoto || isUploading || isOffline) return;
    onSubmitProof(task.id, resolvedPhoto, notes.trim());
    clearWorkerTaskDraft(workerId, task.id);
    onClose();
  };

  const sortedHistory = [...(task.activityHistory ?? [])].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#040B16]/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="worker-task-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#263C56] bg-[#10243D] text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#263C56] bg-[#0B1F36] px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#152C48] px-2 py-0.5 font-mono text-xs font-semibold text-[#63D8E8]">
                {task.id}
              </span>
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
            </div>
            <h2
              id="worker-task-title"
              className="text-lg font-bold text-[#F5F8FF]"
            >
              {task.title}
            </h2>
            <p className="text-xs text-[#A5B4C8]">
              {CATEGORY_LABELS[task.category]} • {task.ward}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 pb-safe sm:p-5">
          {hasConflict && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E6B65C]/40 bg-[#E6B65C]/15 p-3.5 text-xs text-[#E6B65C]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E6B65C]" />
              <div>
                <p className="font-semibold">Server Update Detected</p>
                <p className="mt-0.5 text-[#F5F8FF]/90">
                  This task was updated on the server since your local draft was
                  saved. Please review the current status before submitting.
                </p>
              </div>
            </div>
          )}

          {task.rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-500/15 p-3.5 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div>
                <p className="font-semibold">Coordinator Rejection Reason</p>
                <p className="mt-0.5">{task.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Description & Location */}
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[#A5B4C8]">
              {task.description}
            </p>
            <div className="space-y-2 rounded-xl border border-[#263C56] bg-[#0B1F36] p-3.5 text-xs text-[#A5B4C8]">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#13B8A6]" />
                <div>
                  <p className="font-semibold text-[#F5F8FF]">{task.ward}</p>
                  <p>{task.address}</p>
                  {hasCoords && (
                    <p className="font-mono text-[11px] text-[#63D8E8]">
                      {task.latitude.toFixed(5)}, {task.longitude.toFixed(5)}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#263C56] pt-2">
                <span>Assigned: {formatDateTime(task.assignedAt)}</span>
                <span>SLA: {formatDateTime(task.slaDeadline)}</span>
              </div>
              {directionsUrl && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#13B8A6]/40 bg-[#13B8A6]/15 px-3 py-2 text-xs font-semibold text-[#63D8E8] hover:bg-[#13B8A6]/25"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Open Directions in Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          {/* Before Photo */}
          {task.beforePhotoUrl && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">
                Reported Photo (Before)
              </p>
              <div className="overflow-hidden rounded-xl border border-[#263C56] bg-[#0B1F36]">
                <IssueImage
                  src={task.beforePhotoUrl}
                  alt={task.title}
                  className="h-44 w-full object-cover"
                />
              </div>
            </div>
          )}

          {/* Start Work Action */}
          {canStart && (
            <div className="rounded-xl border border-[#3D8BFF]/40 bg-[#1769FF]/15 p-4">
              <p className="text-xs text-[#F5F8FF]">
                Ready to begin cleanup at this location?
              </p>
              <Button
                variant="primary"
                className="mt-3 min-h-[44px] w-full"
                disabled={isOffline}
                onClick={() => onStartWork(task.id)}
                leftIcon={<Play className="h-4 w-4" />}
              >
                {isOffline ? "Reconnect to Start Work" : "Start Work"}
              </Button>
            </div>
          )}

          {/* Execution & Proof Submission */}
          {canSubmitProof && (
            <div className="space-y-4 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4">
              <h3 className="text-sm font-semibold text-[#F5F8FF]">
                Completion Checklist &amp; Proof
              </h3>

              <div className="space-y-2">
                {CHECKLIST_ITEMS.map((item) => (
                  <label
                    key={item.id}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#263C56] bg-[#10243D] p-3 text-xs text-[#F5F8FF]"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[item.id])}
                      onChange={(e) =>
                        setChecklist((prev) => ({
                          ...prev,
                          [item.id]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-[#263C56] bg-[#0B1F36] accent-[#13B8A6]"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="worker-completion-notes"
                  className="block text-xs font-medium text-[#F5F8FF]"
                >
                  Completion Notes (saved locally until submitted)
                </label>
                <textarea
                  id="worker-completion-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe the cleanup performed..."
                  className="w-full rounded-xl border border-[#263C56] bg-[#10243D] p-2.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="text-xs font-medium text-[#63D8E8] hover:underline cursor-pointer"
                  >
                    Save Draft Locally
                  </button>
                  {draftSavedAt && (
                    <span className="text-[11px] text-[#A5B4C8]">
                      Saved locally at {formatDateTime(draftSavedAt)}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#263C56] bg-[#10243D] px-4 py-3 text-xs font-medium text-[#F5F8FF] hover:border-[#63D8E8]">
                  <Camera className="h-4 w-4 text-[#63D8E8]" />
                  <span>
                    {isUploading
                      ? `Uploading (${uploadProgress}%)...`
                      : resolvedPhoto
                        ? "Replace After-Cleanup Photo"
                        : "Upload After-Cleanup Photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    disabled={isUploading || isOffline}
                    onChange={(e) => onUploadAfterPhoto(task.id, e)}
                  />
                </label>
                {uploadError && (
                  <p className="text-xs text-red-400">{uploadError}</p>
                )}
                {resolvedPhoto && (
                  <div className="overflow-hidden rounded-xl border border-[#263C56] bg-[#10243D]">
                    <IssueImage
                      src={resolvedPhoto}
                      alt="After cleanup preview"
                      className="h-40 w-full object-cover"
                    />
                  </div>
                )}
              </div>

              <Button
                variant="secondary"
                className="min-h-[46px] w-full"
                disabled={!resolvedPhoto || isUploading || isOffline}
                onClick={handleSubmit}
                leftIcon={<Send className="h-4 w-4" />}
              >
                {isOffline
                  ? "Offline — Save Draft & Submit When Online"
                  : "Submit Completion Evidence"}
              </Button>
            </div>
          )}

          {isLocked && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#16A67A]/40 bg-[#16A67A]/15 p-3.5 text-xs text-[#34D399]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A67A]" />
              <span>
                {task.status === "pending_verification"
                  ? "Completion evidence submitted. Awaiting coordinator verification."
                  : "This task has been verified and completed."}
              </span>
            </div>
          )}

          {/* Activity Timeline */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F5F8FF]">
              Activity History
            </h3>
            {sortedHistory.length === 0 ? (
              <EmptyState
                title="No activity recorded"
                message="Task events will appear here."
              />
            ) : (
              <ol className="relative space-y-3 border-l border-[#263C56] pl-5">
                {sortedHistory.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[25px] top-1 h-3 w-3 rounded-full border-2 border-[#10243D] bg-[#13B8A6]" />
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs font-medium text-[#F5F8FF]">
                        {ev.action}
                      </p>
                      <span className="flex items-center gap-1 text-[11px] text-[#A5B4C8]">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A5B4C8]">By {ev.actor}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
