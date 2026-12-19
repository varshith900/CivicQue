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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="worker-task-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-200/80 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {task.id}
              </span>
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
            </div>
            <h2
              id="worker-task-title"
              className="text-lg font-bold text-slate-900"
            >
              {task.title}
            </h2>
            <p className="text-xs text-slate-500">
              {CATEGORY_LABELS[task.category]} • {task.ward}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {hasConflict && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Server Update Detected</p>
                <p className="mt-0.5">
                  This task was updated on the server since your local draft was
                  saved. Please review the current status before submitting.
                </p>
              </div>
            </div>
          )}

          {task.rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Coordinator Rejection Reason</p>
                <p className="mt-0.5">{task.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Description & Location */}
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-slate-700">
              {task.description}
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-600 space-y-2">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                <div>
                  <p className="font-semibold text-slate-800">{task.ward}</p>
                  <p>{task.address}</p>
                  {hasCoords && (
                    <p className="font-mono text-[11px] text-slate-500">
                      {task.latitude.toFixed(5)}, {task.longitude.toFixed(5)}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                <span>Assigned: {formatDateTime(task.assignedAt)}</span>
                <span>SLA: {formatDateTime(task.slaDeadline)}</span>
              </div>
              {directionsUrl && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100"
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
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Reported Photo (Before)
              </p>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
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
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-xs text-slate-700">
                Ready to begin cleanup at this location?
              </p>
              <Button
                variant="primary"
                className="mt-3 w-full"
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
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Completion Checklist & Proof
              </h3>

              <div className="space-y-2">
                {CHECKLIST_ITEMS.map((item) => (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700"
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
                      className="h-4 w-4 rounded border-slate-300 text-[#166534] focus:ring-[#166534]"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="worker-completion-notes"
                  className="block text-xs font-medium text-slate-700"
                >
                  Completion Notes (saved locally until submitted)
                </label>
                <textarea
                  id="worker-completion-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe the cleanup performed..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#166534]"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="text-xs font-medium text-[#166534] hover:underline"
                  >
                    Save Draft Locally
                  </button>
                  {draftSavedAt && (
                    <span className="text-[11px] text-slate-400">
                      Saved locally at {formatDateTime(draftSavedAt)}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-3 text-xs font-medium text-slate-700 hover:border-[#166534]">
                  <Camera className="h-4 w-4 text-[#166534]" />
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
                  <p className="text-xs text-rose-600">{uploadError}</p>
                )}
                {resolvedPhoto && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <IssueImage
                      src={resolvedPhoto}
                      alt="After cleanup preview"
                      className="h-40 w-full object-cover"
                    />
                  </div>
                )}
              </div>

              <Button
                variant="primary"
                className="w-full"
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
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                {task.status === "pending_verification"
                  ? "Completion evidence submitted. Awaiting coordinator verification."
                  : "This task has been verified and resolved."}
              </span>
            </div>
          )}

          {/* Activity Timeline */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Activity History
            </h3>
            {sortedHistory.length === 0 ? (
              <EmptyState
                title="No activity recorded"
                message="Task events will appear here."
              />
            ) : (
              <ol className="relative space-y-3 border-l border-slate-200 pl-5">
                {sortedHistory.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[25px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#166534]" />
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs font-medium text-slate-900">
                        {ev.action}
                      </p>
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">By {ev.actor}</p>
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
