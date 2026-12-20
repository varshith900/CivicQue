import { Suspense } from "react";
import { requireServerRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CoordinatorDashboard } from "@/components/dashboard/CoordinatorDashboard";

async function CoordinatorContent() {
  await requireServerRole(["coordinator"]);
  return (
    <DashboardShell role="coordinator">
      <CoordinatorDashboard />
    </DashboardShell>
  );
}

export default function CoordinatorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading coordinator workspace...
        </div>
      }
    >
      <CoordinatorContent />
    </Suspense>
  );
}
