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
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
          Loading coordinator workspace...
        </div>
      }
    >
      <CoordinatorContent />
    </Suspense>
  );
}
