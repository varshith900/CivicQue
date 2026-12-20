import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AccountSettingsCard } from "@/components/dashboard/AccountWorkspace";

async function CoordinatorSettingsContent() {
  await requireServerRole(["coordinator"]);
  return (
    <DashboardShell role="coordinator">
      <AccountSettingsCard />
    </DashboardShell>
  );
}

export default function CoordinatorSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading settings...
        </div>
      }
    >
      <CoordinatorSettingsContent />
    </Suspense>
  );
}
