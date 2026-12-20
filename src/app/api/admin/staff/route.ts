import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { requireAdminApi, verifySameOrigin } from "@/lib/auth/server";

interface StaffActionBody {
  uid?: string;
  action?: "approve" | "reject" | "suspend" | "reactivate";
  ward?: string;
  reason?: string;
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: "Cross-origin request rejected." }, { status: 403 });
  }

  const { session, errorResponse } = await requireAdminApi();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = (await request.json()) as StaffActionBody;
    const { uid, action, ward, reason } = body;

    if (!uid || !action || !["approve", "reject", "suspend", "reactivate"].includes(action)) {
      return NextResponse.json({ success: false, error: "Invalid request parameters." }, { status: 400 });
    }

    if (action === "reject" && (!reason || !reason.trim())) {
      return NextResponse.json({ success: false, error: "A rejection reason is required." }, { status: 400 });
    }

    const db = getAdminDb();
    const adminAuth = getAdminAuth();
    const userRef = db.collection("users").doc(uid);
    const snap = await userRef.get();

    if (!snap.exists) {
      return NextResponse.json({ success: false, error: "User not found." }, { status: 404 });
    }

    const userData = snap.data() || {};
    const now = new Date().toISOString();

    if (action === "approve") {
      const requestedRole =
        userData.requestedRole === "coordinator" || userData.requestedRole === "worker"
          ? userData.requestedRole
          : "worker";
      const assignedWard = ward?.trim() || (userData.ward as string) || "";

      await userRef.set(
        {
          role: requestedRole,
          staffStatus: "approved",
          ward: assignedWard || null,
          approvedBy: session.uid,
          approvedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
      await adminAuth.setCustomUserClaims(uid, { role: requestedRole });
      await db.collection("notifications").add({
        userId: uid,
        title: "Staff Application Approved",
        message: `Your ${requestedRole} account has been approved${assignedWard ? ` for ${assignedWard}` : ""}.`,
        read: false,
        createdAt: now,
      });
    } else if (action === "reject") {
      await userRef.set(
        {
          role: "resident",
          staffStatus: "rejected",
          rejectionReason: reason!.trim(),
          rejectedBy: session.uid,
          rejectedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
      await adminAuth.setCustomUserClaims(uid, { role: "resident" });
      await db.collection("notifications").add({
        userId: uid,
        title: "Staff Application Rejected",
        message: `Your application was rejected. Reason: ${reason!.trim()}`,
        read: false,
        createdAt: now,
      });
    } else if (action === "suspend") {
      await userRef.set(
        {
          staffStatus: "suspended",
          suspendedBy: session.uid,
          suspendedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    } else if (action === "reactivate") {
      await userRef.set(
        {
          staffStatus: "approved",
          reactivatedBy: session.uid,
          reactivatedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    await db.collection("auditLogs").add({
      action: `staff_${action}`,
      targetUid: uid,
      actorUid: session.uid,
      actorEmail: session.email,
      reason: reason?.trim() || null,
      ward: ward?.trim() || (userData.ward as string) || null,
      createdAt: now,
    });

    return NextResponse.json({ success: true, action, uid });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update staff status.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
