import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ResidentDashboard } from "@/components/dashboard/ResidentDashboard";

async function ResidentContent() {
  await requireServerRole(["resident"]);
  return (
    <DashboardShell role="resident">
      <ResidentDashboard />
    </DashboardShell>
  );
}

export default function ResidentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading resident workspace...
        </div>
      }
    >
      <ResidentContent />
    </Suspense>
  );
}
