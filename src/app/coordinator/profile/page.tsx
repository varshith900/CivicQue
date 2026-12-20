import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AccountProfileCard } from "@/components/dashboard/AccountWorkspace";

async function CoordinatorProfileContent() {
  await requireServerRole(["coordinator"]);
  return (
    <DashboardShell role="coordinator">
      <AccountProfileCard role="coordinator" />
    </DashboardShell>
  );
}

export default function CoordinatorProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading profile...
        </div>
      }
    >
      <CoordinatorProfileContent />
    </Suspense>
  );
}
