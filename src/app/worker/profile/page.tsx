import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AccountProfileCard } from "@/components/dashboard/AccountWorkspace";

async function WorkerProfileContent() {
  await requireServerRole(["worker"]);
  return (
    <DashboardShell role="worker">
      <AccountProfileCard role="worker" />
    </DashboardShell>
  );
}

export default function WorkerProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading profile...
        </div>
      }
    >
      <WorkerProfileContent />
    </Suspense>
  );
}
