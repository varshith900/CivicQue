import React from "react";
import { AlertTriangle, Inbox, Loader2, RefreshCw } from "lucide-react";
import { Button } from "./Button";

export function LoadingState({
  message = "Loading civic data...",
}: {
  message?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#263C56] bg-[#10243D] p-12 text-center shadow-[var(--shadow-card)]">
      <Loader2 className="h-8 w-8 animate-spin text-[#3D8BFF]" />
      <p className="mt-3 text-sm font-medium text-[#A5B4C8]">{message}</p>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message = "We couldn't load this information. Please try again.",
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-400/35 bg-red-500/10 p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/20 text-red-300">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#F5F8FF]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#A5B4C8]">{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title = "No records found",
  message = "There are no items to display here yet.",
  action,
}: {
  title?: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#263C56] bg-[#0B1F36]/70 p-10 text-center sm:p-12">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#152C48] text-[#63D8E8]">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#F5F8FF]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#A5B4C8]">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
