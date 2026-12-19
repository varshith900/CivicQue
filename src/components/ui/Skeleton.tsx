import React from "react";

export function CardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="h-4 w-1/3 rounded bg-slate-200" />
      <div className="mt-3 h-7 w-1/2 rounded bg-slate-200" />
      <div className="mt-4 h-3 w-full rounded bg-slate-100" />
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="h-5 w-1/4 rounded bg-slate-200" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full rounded bg-slate-100" />
      ))}
    </div>
  );
}
