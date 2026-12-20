import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AccountSettingsCard } from "@/components/dashboard/AccountWorkspace";

async function WorkerSettingsContent() {
  await requireServerRole(["worker"]);
  return (
    <DashboardShell role="worker">
      <AccountSettingsCard />
    </DashboardShell>
  );
}

export default function WorkerSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading settings...
        </div>
      }
    >
      <WorkerSettingsContent />
    </Suspense>
  );
}
