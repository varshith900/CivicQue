import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireAdminApi, verifySameOrigin } from "@/lib/auth/server";

interface WardActionBody {
  action?: "create" | "deactivate";
  id?: string;
  name?: string;
  code?: string;
  localities?: string;
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: "Cross-origin request rejected." }, { status: 403 });
  }

  const { session, errorResponse } = await requireAdminApi();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = (await request.json()) as WardActionBody;
    const { action, id, name, code, localities } = body;
    const db = getAdminDb();
    const now = new Date().toISOString();

    if (action === "create") {
      if (!name?.trim() || !code?.trim()) {
        return NextResponse.json({ success: false, error: "Ward name and code are required." }, { status: 400 });
      }
      const ref = await db.collection("wards").add({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        localities: (localities || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        active: true,
        createdBy: session.uid,
        createdAt: now,
        updatedAt: now,
      });
      await db.collection("auditLogs").add({
        action: "ward_create",
        targetWardId: ref.id,
        wardName: name.trim(),
        actorUid: session.uid,
        actorEmail: session.email,
        createdAt: now,
      });
      return NextResponse.json({ success: true, id: ref.id });
    }

    if (action === "deactivate" && id) {
      await db.collection("wards").doc(id).set({ active: false, updatedAt: now }, { merge: true });
      await db.collection("auditLogs").add({
        action: "ward_deactivate",
        targetWardId: id,
        actorUid: session.uid,
        actorEmail: session.email,
        createdAt: now,
      });
      return NextResponse.json({ success: true, id });
    }

    return NextResponse.json({ success: false, error: "Invalid ward action." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to manage ward.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
