import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AccountProfileCard } from "@/components/dashboard/AccountWorkspace";

async function ResidentProfileContent() {
  await requireServerRole(["resident"]);
  return (
    <DashboardShell role="resident">
      <AccountProfileCard role="resident" />
    </DashboardShell>
  );
}

export default function ResidentProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading profile...
        </div>
      }
    >
      <ResidentProfileContent />
    </Suspense>
  );
}
