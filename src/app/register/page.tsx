"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
  User,
} from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Truck,
  User as UserIcon,
  Users,
} from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { useCivic } from "@/context/CivicContext";
import { UserRole } from "@/types/civic";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CivicLogo } from "@/components/ui/CivicLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LocationSelector } from "@/components/location/LocationSelector";

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!pw) return { score: 0, label: "", color: "bg-[#263C56]" };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 25, label: "Weak", color: "bg-red-500" };
  if (score === 2) return { score: 50, label: "Fair", color: "bg-[#E6B65C]" };
  if (score === 3) return { score: 75, label: "Good", color: "bg-[#3D8BFF]" };
  return { score: 100, label: "Strong", color: "bg-[#16A67A]" };
}

const ROLE_CARDS: Array<{
  id: UserRole;
  title: string;
  subtitle: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  points: string[];
  accentBorder: string;
  accentIcon: string;
}> = [
  {
    id: "resident",
    title: "Resident / Citizen",
    subtitle: "For neighbourhood members",
    icon: Users,
    points: [
      "Report local sanitation issues",
      "Track complaints in real time",
      "Receive status updates",
    ],
    accentBorder: "border-[#3D8BFF] ring-2 ring-[#3D8BFF]/25 bg-[#152C48]",
    accentIcon: "bg-[#1769FF] text-[#F5F8FF]",
  },
  {
    id: "coordinator",
    title: "Ward Coordinator",
    subtitle: "For municipal ward leads",
    badge: "Approval Required",
    icon: ShieldCheck,
    points: [
      "Manage ward complaints",
      "Assign field workers",
      "Verify completed work",
    ],
    accentBorder: "border-[#13B8A6] ring-2 ring-[#13B8A6]/25 bg-[#152C48]",
    accentIcon: "bg-[#13B8A6] text-[#071426]",
  },
  {
    id: "worker",
    title: "Field Worker",
    subtitle: "For sanitation crews",
    badge: "Approval Required",
    icon: Truck,
    points: [
      "Receive assigned tasks",
      "Update task progress",
      "Upload completion evidence",
    ],
    accentBorder: "border-[#E6B65C] ring-2 ring-[#E6B65C]/25 bg-[#152C48]",
    accentIcon: "bg-[#E6B65C] text-[#071426]",
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const { wards } = useCivic();

  const [role, setRole] = useState<UserRole>("resident");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+91");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ward, setWard] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [organization, setOrganization] = useState("");
  const [staffId, setStaffId] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  function validateRoleFields(): string | null {
    if (!fullName.trim()) return "Please enter your full name.";
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone === "+91" || cleanPhone.length < 8) {
      return "Please enter a valid phone number.";
    }
    if (!ward.trim()) {
      return role === "worker"
        ? "Please select or enter your preferred ward."
        : "Please select or enter your locality / ward.";
    }
    if (role === "resident" && !address.trim()) {
      return "Please enter your exact street address or pin it on the map.";
    }
    if (role !== "resident" && !organization.trim()) {
      return "Please enter your municipal organization.";
    }
    if (role === "coordinator" && !staffId.trim()) {
      return "Please enter your staff identification number.";
    }
    if (!acceptedTerms) {
      return "Please acknowledge the terms and privacy notice to continue.";
    }
    return null;
  }

  async function establishServerSession(user: User) {
    const idToken = await user.getIdToken(true);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idToken,
        fullName: fullName.trim() || user.displayName || undefined,
        phone:
          phone.trim() && phone.trim() !== "+91"
            ? phone.trim()
            : user.phoneNumber || undefined,
        ward: ward.trim(),
        address: role === "resident" ? address.trim() : undefined,
        latitude: role === "resident" ? latitude : undefined,
        longitude: role === "resident" ? longitude : undefined,
        requestedRole: role,
        organization: role !== "resident" ? organization.trim() : undefined,
        staffId: role !== "resident" ? staffId.trim() : undefined,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(
        data?.error || "Failed to establish secure server session."
      );
    }

    try {
      window.localStorage.setItem(
        "civicque_active_user",
        JSON.stringify(data.user)
      );
    } catch {
      // ignore storage errors
    }

    return data.user as { role: UserRole; staffStatus?: string };
  }

  async function handleGoogleRegister() {
    setError(null);
    const validationErr = validateRoleFields();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const serverUser = await establishServerSession(cred.user);

      if (serverUser.staffStatus === "pending") {
        setPendingApproval(true);
        return;
      }

      router.push(`/${serverUser.role}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Google registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const validationErr = validateRoleFields();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      await updateProfile(cred.user, { displayName: fullName.trim() });
      const serverUser = await establishServerSession(cred.user);

      if (serverUser.staffStatus === "pending") {
        setPendingApproval(true);
        return;
      }

      router.push(`/${serverUser.role}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Account creation failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#071426] text-[#F5F8FF]">
      <div
        aria-hidden="true"
        className="civic-grid-bg pointer-events-none fixed inset-0 opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 right-0 h-96 w-96 rounded-full bg-[#1769FF]/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 h-80 w-80 rounded-full bg-[#13B8A6]/15 blur-[120px]"
      />

      {/* Dedicated Onboarding Header */}
      <header className="sticky top-0 z-30 border-b border-[#263C56]/80 bg-[#071426]/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/" className="group flex shrink-0 items-center">
            <CivicLogo size="md" />
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <span className="hidden whitespace-nowrap text-xs text-[#A5B4C8] sm:inline">
              Already have an account?
            </span>
            <Link href="/login" className="shrink-0">
              <Button
                variant="outline"
                size="sm"
                className="min-h-[40px] whitespace-nowrap"
              >
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl px-4 py-8 pb-safe sm:px-6 sm:py-10 lg:py-14">
        {pendingApproval ? (
          <div className="animate-fade-in-up civic-glass mx-auto max-w-lg rounded-2xl border border-[#263C56] p-8 text-center shadow-[var(--shadow-elevated)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E6B65C]/40 bg-[#E6B65C]/15 text-[#E6B65C]">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-[#F5F8FF]">
              Application Under Review
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#A5B4C8]">
              Thank you, <strong className="text-[#F5F8FF]">{fullName}</strong>.
              Your{" "}
              <strong className="text-[#63D8E8]">
                {role === "coordinator" ? "Ward Coordinator" : "Field Worker"}
              </strong>{" "}
              registration has been submitted. An administrator must approve
              your account and assign your official ward before you can access
              staff operations.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link href="/login">
                <Button className="w-full sm:w-auto">Go to Sign In</Button>
              </Link>
              <Link href="/">
                <Button variant="outline" className="w-full sm:w-auto">
                  Return Home
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="animate-fade-in-up space-y-8">
            <div className="text-center">
              <Badge variant="primary" className="mb-3">
                CivicQue Onboarding
              </Badge>
              <h1 className="text-[clamp(1.65rem,4vw,2.25rem)] font-bold leading-tight tracking-tight text-[#F5F8FF]">
                Create your CivicQue account
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm text-[#A5B4C8]">
                Choose your role below to get started. Staff accounts require
                administrator verification before accessing ward operations.
              </p>
            </div>

            {/* 3 Role Selection Cards */}
            <div className="grid gap-3.5 sm:gap-4 md:grid-cols-3">
              {ROLE_CARDS.map((card) => {
                const Icon = card.icon;
                const selected = role === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setRole(card.id);
                      setError(null);
                    }}
                    className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-all cursor-pointer ${
                      selected
                        ? `${card.accentBorder} shadow-[var(--shadow-elevated)] -translate-y-0.5`
                        : "border-[#263C56] bg-[#10243D]/90 hover:border-[#3D8BFF]/50 hover:bg-[#152C48]/70"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                            selected
                              ? card.accentIcon
                              : "border border-[#263C56] bg-[#0B1F36] text-[#63D8E8]"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        {card.badge && (
                          <span className="rounded-full border border-[#E6B65C]/40 bg-[#E6B65C]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#E6B65C]">
                            {card.badge}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-4 text-base font-bold text-[#F5F8FF]">
                        {card.title}
                      </h2>
                      <p className="text-xs text-[#A5B4C8]">{card.subtitle}</p>
                    </div>
                    <ul className="mt-4 space-y-1.5 border-t border-[#263C56] pt-3 text-xs text-[#F5F8FF]/90">
                      {card.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#13B8A6]" />
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            {/* Registration Form Card */}
            <div className="civic-glass rounded-2xl border border-[#263C56] p-5 shadow-[var(--shadow-elevated)] sm:p-8">
              {role !== "resident" && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#E6B65C]/40 bg-[#E6B65C]/10 px-4 py-3 text-xs text-[#F5F8FF]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E6B65C]" />
                  <span>
                    Selecting{" "}
                    <strong className="text-[#E6B65C]">
                      {role === "coordinator"
                        ? "Ward Coordinator"
                        : "Field Worker"}
                    </strong>{" "}
                    submits a staff application. Your account will stay{" "}
                    <strong>pending administrator approval</strong> until
                    verified.
                  </span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-xs font-medium text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleEmailRegister} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                    >
                      Full Name <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                      <input
                        id="reg-name"
                        type="text"
                        placeholder="Ananya Sharma"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                    >
                      Phone Number <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                      <input
                        id="reg-phone"
                        type="tel"
                        placeholder="+919876543210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                      />
                    </div>
                  </div>
                </div>

                {/* Role-Specific Location / Staff Fields */}
                <LocationSelector
                  ward={ward}
                  onWardChange={setWard}
                  wardLabel={
                    role === "coordinator"
                      ? "Requested Ward"
                      : role === "worker"
                      ? "Preferred Ward"
                      : "Locality / Ward"
                  }
                  knownWards={wards}
                  address={address}
                  onAddressChange={setAddress}
                  showAddressAndMap={role === "resident"}
                  lat={latitude}
                  lng={longitude}
                  onCoordinatesChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                  }}
                />

                {role !== "resident" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-org"
                        className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                      >
                        Municipal Organization{" "}
                        <span className="text-red-400">*</span>
                      </label>
                      <input
                        id="reg-org"
                        type="text"
                        placeholder="Municipal Sanitation Department"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        required
                        className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] px-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-staff-id"
                        className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                      >
                        {role === "coordinator"
                          ? "Staff Identification *"
                          : "Employee ID (Optional)"}
                      </label>
                      <input
                        id="reg-staff-id"
                        type="text"
                        placeholder="EMP-2048"
                        value={staffId}
                        onChange={(e) => setStaffId(e.target.value)}
                        required={role === "coordinator"}
                        className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] px-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                  >
                    Email Address <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                    <input
                      id="reg-email"
                      type="email"
                      placeholder="you@neighbourhood.org"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                    >
                      Password <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                      <input
                        id="reg-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Minimum 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={6}
                        className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-11 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {password && (
                      <div className="mt-1.5 space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1F36]">
                          <div
                            className={`h-full transition-all ${strength.color}`}
                            style={{ width: `${strength.score}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-[#A5B4C8]">
                          Strength:{" "}
                          <strong className="text-[#F5F8FF]">
                            {strength.label}
                          </strong>
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-confirm-password"
                      className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                    >
                      Confirm Password <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                      <input
                        id="reg-confirm-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={6}
                        className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                      />
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#A5B4C8]">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#263C56] bg-[#0B1F36] accent-[#1769FF]"
                  />
                  <span>
                    I acknowledge CivicQue&apos;s civic reporting terms and
                    understand my profile information is used solely for ward
                    sanitation coordination.
                  </span>
                </label>

                <div className="space-y-3 pt-1">
                  <Button
                    type="submit"
                    disabled={loading}
                    className="min-h-[46px] w-full rounded-xl font-semibold"
                  >
                    {loading ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating account...
                      </span>
                    ) : role === "resident" ? (
                      "Create Resident Account"
                    ) : (
                      `Submit ${
                        role === "coordinator" ? "Coordinator" : "Worker"
                      } Application`
                    )}
                  </Button>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-[#263C56]" />
                    <span className="mx-3 text-[11px] font-medium uppercase tracking-wider text-[#A5B4C8]">
                      or
                    </span>
                    <div className="flex-grow border-t border-[#263C56]" />
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={loading}
                    onClick={handleGoogleRegister}
                    className="min-h-[44px] w-full rounded-xl"
                  >
                    Continue with Google
                  </Button>
                </div>
              </form>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#263C56] pt-4 text-xs text-[#A5B4C8]">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 hover:text-[#63D8E8]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Return Home
                </Link>
                <span>
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[#63D8E8] hover:underline"
                  >
                    Sign In
                  </Link>
                </span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
