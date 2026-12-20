import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import type { UserRole } from "@/types/civic";

export const SESSION_COOKIE_NAME = "civicque_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 5; // 5 days

const VALID_ROLES: UserRole[] = ["resident", "worker", "coordinator"];

export interface ServerSessionUser {
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  ward: string | null;
  isAdmin?: boolean;
}

export function normalizeRole(value: unknown): UserRole {
  if (typeof value === "string" && VALID_ROLES.includes(value as UserRole)) {
    return value as UserRole;
  }
  return "resident";
}

export function verifySameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const expectedOrigin = request.nextUrl.origin;

  if (origin) {
    return origin === expectedOrigin;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }

  return false;
}

export async function getServerSession(): Promise<ServerSessionUser | null> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) return null;

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);

    const adminDb = getAdminDb();
    const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
    const userData = userSnap.exists ? userSnap.data() : undefined;

    const role = normalizeRole(userData?.role ?? decoded.role);

    return {
      uid: decoded.uid,
      email: (userData?.email as string) || decoded.email || "",
      fullName:
        (userData?.fullName as string) ||
        decoded.name ||
        decoded.email ||
        decoded.phone_number ||
        "Citizen",
      phone: (userData?.phone as string) || decoded.phone_number || "",
      role,
      ward: (userData?.ward as string) || null,
      isAdmin: Boolean(decoded.admin === true || userData?.isAdmin === true),
    };
  } catch {
    return null;
  }
}

export async function requireServerSession(
  loginRedirect = "/login"
): Promise<ServerSessionUser> {
  const session = await getServerSession();
  if (!session) {
    redirect(loginRedirect);
  }
  return session;
}

export async function requireServerRole(
  allowedRoles: UserRole[]
): Promise<ServerSessionUser> {
  const session = await requireServerSession("/login");
  if (!allowedRoles.includes(session.role)) {
    redirect(`/${session.role}`);
  }
  return session;
}

export async function requireApiRole(
  request: NextRequest,
  allowedRoles: UserRole[]
): Promise<
  | { session: ServerSessionUser; errorResponse?: never }
  | { session?: never; errorResponse: NextResponse }
> {
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  try {
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
    const adminDb = getAdminDb();
    const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
    const userData = userSnap.exists ? userSnap.data() : undefined;

    const role = normalizeRole(userData?.role ?? decoded.role);

    if (!allowedRoles.includes(role)) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: "Forbidden: insufficient role permissions." },
          { status: 403 }
        ),
      };
    }

    return {
      session: {
        uid: decoded.uid,
        email: (userData?.email as string) || decoded.email || "",
        fullName:
          (userData?.fullName as string) ||
          decoded.name ||
          decoded.email ||
          decoded.phone_number ||
          "Citizen",
        phone: (userData?.phone as string) || decoded.phone_number || "",
        role,
        ward: (userData?.ward as string) || null,
      },
    };
  } catch {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Invalid or expired session." },
        { status: 401 }
      ),
    };
  }
}

export async function requireServerAdmin(): Promise<ServerSessionUser> {
  const session = await getServerSession();
  if (!session) {
    redirect("/login?redirect=/admin");
  }
  if (!session.isAdmin) {
    redirect(`/${session.role}`);
  }
  return session;
}

export async function requireAdminApi(): Promise<
  | { session: ServerSessionUser; errorResponse?: undefined }
  | { session?: undefined; errorResponse: NextResponse }
> {
  const session = await getServerSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (!session.isAdmin) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Forbidden: administrator access required." },
        { status: 403 }
      ),
    };
  }
  return { session };
}
