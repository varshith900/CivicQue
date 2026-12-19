import { Suspense } from "react";
import { requireServerSession } from "@/lib/auth/server";
import ReportIssueClient from "./ReportIssueClient";

async function ReportContent() {
  await requireServerSession("/login?redirect=/report");
  return <ReportIssueClient />;
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
          Loading report form...
        </div>
      }
    >
      <ReportContent />
    </Suspense>
  );
}
