import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkerDashboard } from "@/components/dashboard/WorkerDashboard";

async function WorkerContent() {
  await requireServerRole(["worker"]);
  return (
    <DashboardShell role="worker">
      <WorkerDashboard />
    </DashboardShell>
  );
}

export default function WorkerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading worker workspace...
        </div>
      }
    >
      <WorkerContent />
    </Suspense>
  );
}
