"use client";

import React from "react";
import { CheckCircle2, Info, AlertTriangle, X } from "lucide-react";
import { useCivic } from "@/context/CivicContext";

export function ToastContainer() {
  const { toasts, dismissToast } = useCivic();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-3 right-3 z-50 flex flex-col gap-2 sm:bottom-6 sm:left-auto sm:right-4 sm:w-full sm:max-w-sm pb-safe"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "warning" || toast.variant === "error"
            ? AlertTriangle
            : Info;
        const iconColor =
          toast.variant === "success"
            ? "text-[#16A67A]"
            : toast.variant === "warning"
            ? "text-[#E6B65C]"
            : toast.variant === "error"
            ? "text-red-400"
            : "text-[#63D8E8]";

        return (
          <div
            key={toast.id}
            className="flex items-start gap-3 rounded-2xl border border-[#263C56] bg-[#152C48]/95 p-4 text-[#F5F8FF] shadow-[var(--shadow-elevated)] backdrop-blur-md"
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
            <div className="flex-1 text-sm">
              <p className="font-semibold text-[#F5F8FF]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#A5B4C8]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-md p-1 text-[#A5B4C8] hover:bg-[#10243D] hover:text-[#F5F8FF] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
