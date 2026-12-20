import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireAdminApi } from "@/lib/auth/server";

export async function GET() {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const db = getAdminDb();

    const [usersSnap, issuesSnap, wardsSnap, auditSnap] = await Promise.all([
      db.collection("users").get(),
      db.collection("issues").get(),
      db.collection("wards").get(),
      db.collection("auditLogs").orderBy("createdAt", "desc").limit(25).get().catch(() => null),
    ]);

    const users = usersSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Record<string, unknown>[];
    const issues = issuesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Record<string, unknown>[];
    const wards = wardsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Record<string, unknown>[];
    const auditLogs = auditSnap
      ? auditSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
      : [];

    const residents = users.filter((u) => u.role === "resident" && u.staffStatus !== "pending");
    const coordinators = users.filter((u) => u.role === "coordinator" && u.staffStatus !== "suspended");
    const workers = users.filter((u) => u.role === "worker" && u.staffStatus !== "suspended");
    const pendingApplications = users.filter((u) => u.staffStatus === "pending");

    const openComplaints = issues.filter((i) => i.status !== "resolved");
    const completedComplaints = issues.filter((i) => i.status === "resolved");

    const complaintsByWard: Record<string, number> = {};
    for (const issue of issues) {
      const w = typeof issue.ward === "string" && issue.ward.trim() ? issue.ward.trim() : "Unassigned";
      complaintsByWard[w] = (complaintsByWard[w] || 0) + 1;
    }

    return NextResponse.json({
      success: true,
      metrics: {
        totalResidents: residents.length,
        activeCoordinators: coordinators.length,
        activeWorkers: workers.length,
        pendingApplications: pendingApplications.length,
        totalComplaints: issues.length,
        openComplaints: openComplaints.length,
        completedComplaints: completedComplaints.length,
        complaintsByWard,
      },
      pendingApplications,
      staffUsers: users.filter((u) => u.role === "coordinator" || u.role === "worker"),
      wards,
      auditLogs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load admin overview.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
