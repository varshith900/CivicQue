import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AccountSettingsCard } from "@/components/dashboard/AccountWorkspace";

async function ResidentSettingsContent() {
  await requireServerRole(["resident"]);
  return (
    <DashboardShell role="resident">
      <AccountSettingsCard />
    </DashboardShell>
  );
}

export default function ResidentSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading settings...
        </div>
      }
    >
      <ResidentSettingsContent />
    </Suspense>
  );
}
