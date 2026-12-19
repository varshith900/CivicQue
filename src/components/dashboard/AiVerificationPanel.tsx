"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import { AiVerificationResult, SanitationIssue } from "@/types/civic";
import { Button } from "@/components/ui/Button";

interface AiVerificationPanelProps {
  issue: SanitationIssue;
  onResult?: (result: AiVerificationResult) => void;
}

export function AiVerificationPanel({
  issue,
  onResult,
}: AiVerificationPanelProps) {
  const [loading, setLoading] = useState(false);
  const [localResult, setLocalResult] = useState<AiVerificationResult | null>(
    null
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const result = localResult ?? issue.aiVerification;
  const error = localError ?? issue.aiVerificationError;

  const runManualAiCheck = async () => {
    if (!issue.beforePhotoUrl || !issue.afterPhotoUrl) return;
    setLoading(true);
    setLocalError(null);
    try {
      const res = await fetch("/api/verify-cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueId: issue.id,
          beforeImageUrl: issue.beforePhotoUrl,
          afterImageUrl: issue.afterPhotoUrl,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.result) {
        setLocalResult(data.result);
        onResult?.(data.result);
      } else {
        setLocalError(
          data?.error ||
            (res.status === 429
              ? "Too many AI verification requests. Please wait before trying again."
              : "AI verification unavailable. Use manual review.")
        );
      }
    } catch {
      setLocalError(
        "Could not reach AI verification service. Use manual review."
      );
    } finally {
      setLoading(false);
    }
  };

  const badgeStyle =
    result?.recommendation === "Likely Resolved"
      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
      : result?.recommendation === "Likely Not Resolved"
      ? "bg-rose-100 text-rose-800 border-rose-200"
      : "bg-amber-100 text-amber-800 border-amber-200";

  const RecommendationIcon =
    result?.recommendation === "Likely Resolved"
      ? CheckCircle2
      : result?.recommendation === "Likely Not Resolved"
      ? XCircle
      : HelpCircle;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-800">
            Gemini AI Verification (Advisory Only)
          </span>
        </div>

        {issue.afterPhotoUrl && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={runManualAiCheck}
            disabled={loading}
          >
            {loading
              ? "Analyzing..."
              : result
              ? "Re-run AI Check"
              : "Run AI Check"}
          </Button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium">AI Check Unavailable</p>
            <p className="mt-0.5 text-amber-700">{error}</p>
          </div>
        </div>
      )}

      {result ? (
        <div className="space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${badgeStyle}`}
            >
              <RecommendationIcon className="h-3.5 w-3.5" />
              {result.recommendation}
            </span>
            <span className="font-medium text-slate-600">
              Confidence:{" "}
              <strong className="text-slate-900">
                {Math.round(result.confidence_score)}%
              </strong>
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="font-semibold text-slate-700">Before Condition</p>
              <p className="mt-0.5 text-slate-600">
                {result.before_image_condition}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2">
              <p className="font-semibold text-slate-700">After Condition</p>
              <p className="mt-0.5 text-slate-600">
                {result.after_image_condition}
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5">
              <span className="text-slate-500">Issue Type Match: </span>
              <strong className="text-slate-900">
                {result.issue_type_match ? "Yes" : "No"}
              </strong>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5">
              <span className="text-slate-500">Visible Improvement: </span>
              <strong className="text-slate-900">
                {result.visible_improvement ? "Yes" : "No"}
              </strong>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 sm:col-span-1">
              <span className="text-slate-500">Remaining: </span>
              <strong className="text-slate-900">
                {result.remaining_problem}
              </strong>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            AI output is advisory only and never auto-approves or closes an
            issue. Coordinator review is required.
          </p>
        </div>
      ) : (
        !error && (
          <p className="text-xs text-slate-500">
            {loading
              ? "Comparing before and after sanitation photos with Gemini..."
              : "No AI comparison run yet. Click 'Run AI Check' or proceed with manual verification."}
          </p>
        )
      )}
    </div>
  );
}
