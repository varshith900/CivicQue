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
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading report form...
        </div>
      }
    >
      <ReportContent />
    </Suspense>
  );
}
