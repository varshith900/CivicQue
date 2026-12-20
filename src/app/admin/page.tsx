import { Suspense } from "react";
import { requireServerAdmin } from "@/lib/auth/server";
import { AdminControlCentre } from "@/components/admin/AdminControlCentre";

async function AdminContent() {
  const session = await requireServerAdmin();
  return <AdminControlCentre adminEmail={session.email} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#071426] text-sm text-[#A5B4C8]">
          Loading Administrator Control Centre...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
