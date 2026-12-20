import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  getServerSession,
  normalizeRole,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
  verifySameOrigin,
} from "@/lib/auth/server";

interface CreateSessionBody {
  idToken?: string;
  fullName?: string;
  phone?: string;
  ward?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  requestedRole?: "resident" | "coordinator" | "worker";
  organization?: string;
  staffId?: string;
}

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user: session });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as CreateSessionBody;
    const {
      idToken,
      fullName,
      phone,
      ward,
      address,
      latitude,
      longitude,
      requestedRole,
      organization,
      staffId,
    } = body;

    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json(
        { success: false, error: "Missing Firebase ID token." },
        { status: 400 }
      );
    }

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    const adminDb = getAdminDb();

    const userRef = adminDb.collection("users").doc(decoded.uid);
    const existingSnap = await userRef.get();

    // Role integrity: never accept a role from client input.
    // New accounts always start as 'resident'; existing accounts keep their server-stored role.
    const authoritativeRole = normalizeRole(
      existingSnap.exists ? existingSnap.data()?.role : "resident"
    );

    const existingData = existingSnap.exists ? existingSnap.data() : undefined;

    const isStaffApplication =
      !existingSnap.exists &&
      (requestedRole === "coordinator" || requestedRole === "worker");

    const profile: Record<string, unknown> = {
      uid: decoded.uid,
      email: decoded.email || (existingData?.email as string) || "",
      fullName:
        (existingData?.fullName as string) ||
        fullName?.trim() ||
        decoded.name ||
        decoded.email ||
        decoded.phone_number ||
        "Citizen",
      phone:
        (existingData?.phone as string) ||
        phone?.trim() ||
        decoded.phone_number ||
        "",
      role: authoritativeRole,
      ward: (existingData?.ward as string) || ward?.trim() || null,
      address: (existingData?.address as string) || address?.trim() || "",
      latitude:
        typeof existingData?.latitude === "number"
          ? existingData.latitude
          : typeof latitude === "number" && Number.isFinite(latitude)
            ? latitude
            : null,
      longitude:
        typeof existingData?.longitude === "number"
          ? existingData.longitude
          : typeof longitude === "number" && Number.isFinite(longitude)
            ? longitude
            : null,
      updatedAt: new Date().toISOString(),
    };

    if (existingData?.staffStatus || isStaffApplication) {
      profile.staffStatus =
        (existingData?.staffStatus as string) || "pending";
      profile.requestedRole =
        (existingData?.requestedRole as string) || requestedRole;
      profile.organization =
        (existingData?.organization as string) || organization?.trim() || "";
      profile.staffId =
        (existingData?.staffId as string) || staffId?.trim() || "";
    }

    if (!existingSnap.exists) {
      await userRef.set({
        ...profile,
        createdAt: new Date().toISOString(),
      });
    } else {
      await userRef.set(
        {
          email: profile.email,
          fullName: profile.fullName,
          phone: profile.phone,
          ward: profile.ward,
          address: profile.address,
          updatedAt: profile.updatedAt,
        },
        { merge: true }
      );
    }

    const needsProfileCompletion =
      authoritativeRole === "resident" &&
      (!profile.ward || !profile.address || !profile.phone);

    if (decoded.role !== authoritativeRole) {
      await adminAuth.setCustomUserClaims(decoded.uid, {
        role: authoritativeRole,
      });
    }

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_DURATION_SECONDS * 1000,
    });

    const response = NextResponse.json({
      success: true,
      user: profile,
      needsProfileCompletion,
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: sessionCookie,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION_SECONDS,
    });

    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create session.";
    const status = message.includes("Missing Firebase Admin credentials")
      ? 503
      : 401;
    return NextResponse.json(
      { success: false, error: message },
      { status }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (sessionCookie) {
    try {
      const adminAuth = getAdminAuth();
      const decoded = await adminAuth.verifySessionCookie(sessionCookie);
      await adminAuth.revokeRefreshTokens(decoded.sub);
    } catch {
      // Cookie may already be expired/invalid; still clear it below
    }
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
