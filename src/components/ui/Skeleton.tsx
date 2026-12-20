import React from "react";

export function CardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#263C56] bg-[#10243D] p-6 shadow-sm">
      <div className="h-4 w-1/3 rounded bg-[#152C48]" />
      <div className="mt-3 h-7 w-1/2 rounded bg-[#152C48]" />
      <div className="mt-4 h-3 w-full rounded bg-[#0B1F36]" />
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3 rounded-2xl border border-[#263C56] bg-[#10243D] p-6 shadow-sm">
      <div className="h-5 w-1/4 rounded bg-[#152C48]" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full rounded bg-[#0B1F36]" />
      ))}
    </div>
  );
}
