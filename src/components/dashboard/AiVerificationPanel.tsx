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
      ? "bg-[#16A67A]/20 text-[#34D399] border-[#16A67A]/40"
      : result?.recommendation === "Likely Not Resolved"
      ? "bg-red-500/15 text-red-300 border-red-400/40"
      : "bg-[#E6B65C]/15 text-[#E6B65C] border-[#E6B65C]/40";

  const RecommendationIcon =
    result?.recommendation === "Likely Resolved"
      ? CheckCircle2
      : result?.recommendation === "Likely Not Resolved"
      ? XCircle
      : HelpCircle;

  return (
    <div className="space-y-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#63D8E8]" />
          <span className="text-xs font-semibold uppercase tracking-wide text-[#F5F8FF]">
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
        <div className="flex items-start gap-2 rounded-lg border border-[#E6B65C]/40 bg-[#E6B65C]/10 p-2.5 text-xs text-[#E6B65C]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E6B65C]" />
          <div>
            <p className="font-medium">AI Check Unavailable</p>
            <p className="mt-0.5 text-[#F5F8FF]/80">{error}</p>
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
            <span className="font-medium text-[#A5B4C8]">
              Confidence:{" "}
              <strong className="text-[#F5F8FF]">
                {Math.round(result.confidence_score)}%
              </strong>
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-[#263C56] bg-[#10243D] p-2.5">
              <p className="font-semibold text-[#F5F8FF]">Before Condition</p>
              <p className="mt-0.5 text-[#A5B4C8]">
                {result.before_image_condition}
              </p>
            </div>
            <div className="rounded-lg border border-[#263C56] bg-[#10243D] p-2.5">
              <p className="font-semibold text-[#F5F8FF]">After Condition</p>
              <p className="mt-0.5 text-[#A5B4C8]">
                {result.after_image_condition}
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 py-1.5">
              <span className="text-[#A5B4C8]">Issue Type Match: </span>
              <strong className="text-[#F5F8FF]">
                {result.issue_type_match ? "Yes" : "No"}
              </strong>
            </div>
            <div className="rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 py-1.5">
              <span className="text-[#A5B4C8]">Visible Improvement: </span>
              <strong className="text-[#F5F8FF]">
                {result.visible_improvement ? "Yes" : "No"}
              </strong>
            </div>
            <div className="rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 py-1.5 sm:col-span-1">
              <span className="text-[#A5B4C8]">Remaining: </span>
              <strong className="text-[#F5F8FF]">
                {result.remaining_problem}
              </strong>
            </div>
          </div>

          <p className="text-[11px] text-[#A5B4C8]/80">
            AI output is advisory only and never auto-approves or closes an
            issue. Coordinator review is required.
          </p>
        </div>
      ) : (
        !error && (
          <p className="text-xs text-[#A5B4C8]">
            {loading
              ? "Comparing before and after sanitation photos with Gemini..."
              : "No AI comparison run yet. Click 'Run AI Check' or proceed with manual verification."}
          </p>
        )
      )}
    </div>
  );
}
