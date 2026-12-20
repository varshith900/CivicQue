"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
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
  User as UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CivicLogo } from "@/components/ui/CivicLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LocationSelector } from "@/components/location/LocationSelector";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { UserRole } from "@/types/civic";
import { useCivic } from "@/context/CivicContext";

type AuthMode =
  | "login"
  | "signup"
  | "forgot"
  | "complete_profile"
  | "pending_approval";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const m = params.get("mode");
      if (m === "signup" || m === "forgot") {
        return m;
      }
    }
    return "login";
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (mode === "signup") {
      router.replace("/register");
      return;
    }
    const url = new URL(window.location.href);
    if (mode === "forgot") {
      url.searchParams.set("mode", mode);
    } else {
      url.searchParams.delete("mode");
    }
    window.history.replaceState({}, "", url.toString());
  }, [mode, router]);

  const [accountType] = useState<UserRole>("resident");
  const [organization] = useState("");
  const [staffId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+91");
  const { wards } = useCivic();
  const [ward, setWard] = useState<string>("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function validateMandatorySignupFields(): string | null {
    if (!fullName.trim()) {
      return "Please enter your full name.";
    }
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone === "+91" || cleanPhone.length < 8) {
      return "Please enter a valid phone number.";
    }
    if (!ward.trim()) {
      return accountType === "worker"
        ? "Please select your preferred ward."
        : "Please select your locality / ward.";
    }
    if (accountType === "resident" && !address.trim()) {
      return "Please enter your exact street location / address.";
    }
    if (
      (accountType === "coordinator" || accountType === "worker") &&
      !organization.trim()
    ) {
      return "Please enter your municipal organization.";
    }
    if (accountType === "coordinator" && !staffId.trim()) {
      return "Please enter your staff identification.";
    }
    return null;
  }

  async function establishServerSession(
    user: User,
    requireProfileCompleteCheck = false
  ): Promise<{
    role: UserRole;
    needsProfileCompletion: boolean;
    staffStatus?: string;
  }> {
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
        ward,
        address: address.trim() || undefined,
        requestedRole: mode === "signup" ? accountType : undefined,
        organization:
          mode === "signup" && accountType !== "resident"
            ? organization.trim()
            : undefined,
        staffId:
          mode === "signup" && accountType !== "resident"
            ? staffId.trim()
            : undefined,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(
        data?.error || "Failed to establish secure server session."
      );
    }

    const serverUser = data.user as {
      uid: string;
      fullName: string;
      email: string;
      role: UserRole;
      ward: string | null;
      address?: string;
      staffStatus?: string;
    };

    try {
      window.localStorage.setItem(
        "civicque_active_user",
        JSON.stringify(serverUser)
      );
    } catch {
      // ignore storage errors
    }

    return {
      role: serverUser.role,
      needsProfileCompletion:
        requireProfileCompleteCheck && Boolean(data.needsProfileCompletion),
      staffStatus: serverUser.staffStatus,
    };
  }

  async function handleGoogleSignIn() {
    setError(null);
    setMessage(null);

    if (mode === "signup") {
      const validationError = validateMandatorySignupFields();
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const { role: verifiedRole, needsProfileCompletion, staffStatus } =
        await establishServerSession(cred.user, mode === "login");

      if (staffStatus === "pending") {
        setMode("pending_approval");
        return;
      }

      if (needsProfileCompletion) {
        setPendingGoogleUser(cred.user);
        if (!fullName.trim() && cred.user.displayName) {
          setFullName(cred.user.displayName);
        }
        setMode("complete_profile");
        setMessage(
          "Google account connected! Please complete your mandatory locality and contact details to finish registration."
        );
        return;
      }

      router.push(`/${verifiedRole}`);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Google sign-in failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    setLoading(true);
    try {
      const auth = getFirebaseAuth();

      if (mode === "complete_profile") {
        const validationError = validateMandatorySignupFields();
        if (validationError) {
          setError(validationError);
          setLoading(false);
          return;
        }
        const activeUser = pendingGoogleUser ?? auth.currentUser;
        if (!activeUser) {
          setError("Session expired. Please sign in with Google again.");
          setMode("login");
          setLoading(false);
          return;
        }
        const { role: verifiedRole } = await establishServerSession(activeUser);
        router.push(`/${verifiedRole}`);
        router.refresh();
        return;
      }

      if (mode === "login") {
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        const { role: verifiedRole } = await establishServerSession(cred.user);
        router.push(`/${verifiedRole}`);
        router.refresh();
      } else if (mode === "signup") {
        const validationError = validateMandatorySignupFields();
        if (validationError) {
          setError(validationError);
          return;
        }
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(cred.user, { displayName: fullName.trim() });
        const { role: verifiedRole, staffStatus } =
          await establishServerSession(cred.user);
        if (staffStatus === "pending") {
          setMode("pending_approval");
          return;
        }
        setMessage("Account created! Redirecting...");
        router.push(`/${verifiedRole}`);
        router.refresh();
      } else if (mode === "forgot") {
        await sendPasswordResetEmail(auth, email.trim());
        setMessage("Password reset email sent! Check your inbox.");
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Authentication failed. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#071426] text-[#F5F8FF] lg:flex-row">
      {/* Left Brand Panel (Desktop) */}
      <aside className="civic-preserve-dark relative hidden w-full flex-col justify-between overflow-hidden border-r border-[#263C56] bg-gradient-to-br from-[#071426] via-[#0B1F36] to-[#10243D] p-10 text-[#F5F8FF] lg:flex lg:w-[46%] xl:w-[44%] xl:p-14">
        <div
          aria-hidden="true"
          className="civic-grid-bg pointer-events-none absolute inset-0 opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-12 h-80 w-80 rounded-full bg-[#1769FF]/20 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-[#13B8A6]/15 blur-[110px]"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <Link href="/" className="group flex items-center">
            <CivicLogo size="lg" />
          </Link>
          <Badge variant="primary">Civic Sanitation</Badge>
        </div>

        {/* Hero Copy & Benefits */}
        <div className="relative z-10 my-auto max-w-md space-y-8 py-12">
          <div className="space-y-4">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#3D8BFF]/35 bg-[#10243D] px-3.5 py-1 text-xs font-medium text-[#63D8E8]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#13B8A6]" />
              Neighbourhood-First Civic Action
            </p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#F5F8FF] xl:text-4xl">
              Cleaner streets through{" "}
              <span className="bg-gradient-to-r from-[#63D8E8] to-[#13B8A6] bg-clip-text text-transparent">
                coordinated
              </span>{" "}
              local service.
            </h1>
            <p className="text-base leading-relaxed text-[#A5B4C8]">
              Connect with your ward&apos;s sanitation team—report issues in
              seconds, track real-time dispatches, and verify completed
              cleanups.
            </p>
          </div>

          <ul className="space-y-4 text-sm text-[#F5F8FF]">
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1769FF]/20 text-[#63D8E8]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold text-[#F5F8FF]">
                  Geotagged Issue Reporting
                </p>
                <p className="text-xs text-[#A5B4C8]">
                  Pinpoint overflowing bins or dumping hotspots with photo
                  evidence.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#13B8A6]/20 text-[#13B8A6]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold text-[#F5F8FF]">
                  Transparent Ward Dispatch
                </p>
                <p className="text-xs text-[#A5B4C8]">
                  Follow every complaint from submission to field worker
                  assignment.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#16A67A]/20 text-[#34D399]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold text-[#F5F8FF]">
                  Verified Cleanup Proof
                </p>
                <p className="text-xs text-[#A5B4C8]">
                  Before-and-after photo verification ensures accountability.
                </p>
              </div>
            </li>
          </ul>
        </div>

        {/* Footer note */}
        <div className="relative z-10 flex items-center justify-between border-t border-[#263C56] pt-6 text-xs text-[#A5B4C8]">
          <span>Trusted by local wards &amp; residents</span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-[#F5F8FF] transition-colors hover:text-[#63D8E8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return Home
          </Link>
        </div>
      </aside>

      {/* Right Authentication Panel */}
      <div className="relative flex flex-1 flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-10 h-72 w-72 rounded-full bg-[#1769FF]/15 blur-[100px]"
        />

        {/* Compact Mobile Brand Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#263C56] bg-[#0B1F36]/95 px-4 py-3 backdrop-blur-md lg:hidden pt-safe">
          <Link href="/" className="flex shrink-0 items-center">
            <CivicLogo size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#63D8E8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return Home
            </Link>
          </div>
        </header>

        {/* Desktop Theme Toggle */}
        <div className="hidden justify-end px-8 pt-6 lg:flex">
          <ThemeToggle />
        </div>

        <main className="relative z-10 flex flex-1 items-start justify-center px-4 py-6 pb-safe sm:items-center sm:px-6 sm:py-10 lg:px-12 lg:py-8">
          <div className="w-full max-w-md">
            <div className="civic-glass relative overflow-hidden rounded-2xl border border-[#263C56] p-5 shadow-[var(--shadow-elevated)] sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1769FF] via-[#63D8E8] to-[#13B8A6]"
              />
              {/* Card Header */}
              <div className="mb-6 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-bold tracking-tight text-[#F5F8FF] sm:text-2xl">
                    {mode === "login" && "Sign in to CivicQue"}
                    {mode === "signup" && "Create CivicQue Account"}
                    {mode === "complete_profile" && "Complete Your Profile"}
                    {mode === "forgot" && "Reset Password"}
                    {mode === "pending_approval" && "Application Under Review"}
                  </h2>
                  <Badge variant="primary" className="shrink-0">
                    Secure Auth
                  </Badge>
                </div>
                <p className="text-sm leading-relaxed text-[#A5B4C8]">
                  {mode === "login" &&
                    "Access your Resident, Ward Coordinator, or Field Worker workspace."}
                  {mode === "signup" &&
                    "Fill in your mandatory details below before creating your account with Google or Email."}
                  {mode === "complete_profile" &&
                    "Enter your mandatory locality and contact details to finish setting up your Resident account."}
                  {mode === "forgot" &&
                    "Enter your email address to receive a password reset link."}
                  {mode === "pending_approval" &&
                    "Your staff registration has been submitted and is awaiting administrator approval."}
                </p>
              </div>

              {mode === "pending_approval" ? (
                <div className="space-y-5 rounded-2xl border border-[#263C56] bg-[#0B1F36] p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#E6B65C]/40 bg-[#E6B65C]/15 text-[#E6B65C]">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-[#F5F8FF]">
                      Pending Administrator Approval
                    </h3>
                    <p className="text-xs leading-relaxed text-[#A5B4C8]">
                      Your{" "}
                      {accountType === "coordinator"
                        ? "Ward Coordinator"
                        : "Field Worker"}{" "}
                      application has been recorded. An administrator must
                      approve your account and assign your official ward before
                      you can access staff operations.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setMode("login");
                        setError(null);
                        setMessage(null);
                      }}
                    >
                      Back to Sign In
                    </Button>
                    <Link
                      href="/"
                      className="text-xs font-medium text-[#63D8E8] hover:underline"
                    >
                      Return Home
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-3 text-xs font-medium text-red-200"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {message && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-xl border border-[#16A67A]/40 bg-[#16A67A]/15 px-3.5 py-3 text-xs font-medium text-[#34D399]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A67A]" />
                      <span>{message}</span>
                    </div>
                  )}

                  {/* Direct Google & Phone login (Login mode only) */}
                  {mode === "login" && (
                    <>
                      <div className="space-y-2.5">
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl"
                          onClick={handleGoogleSignIn}
                          disabled={loading}
                        >
                          <svg
                            className="h-4 w-4 shrink-0"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path
                              fill="#4285F4"
                              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                            />
                          </svg>
                          Continue with Google
                        </Button>
                      </div>

                      <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-[#263C56]" />
                        <span className="mx-3 shrink text-xs font-medium uppercase tracking-wider text-[#A5B4C8]">
                          or sign in with email
                        </span>
                        <div className="flex-grow border-t border-[#263C56]" />
                      </div>
                    </>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {(mode === "signup" || mode === "complete_profile") && (
                      <>
                        <div className="flex items-start gap-2.5 rounded-xl border border-[#3D8BFF]/35 bg-[#1769FF]/15 px-3.5 py-2.5 text-xs text-[#F5F8FF]">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#63D8E8]" />
                          <div>
                            <span className="font-semibold">Account Type:</span>{" "}
                            Resident / Citizen{" "}
                            <span className="text-[#A5B4C8]">
                              (Staff roles are assigned by an administrator)
                            </span>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="full-name"
                            className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                          >
                            Full Name <span className="text-red-400">*</span>
                          </label>
                          <div className="relative">
                            <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                            <input
                              id="full-name"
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
                            htmlFor="signup-phone"
                            className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                          >
                            Phone Number <span className="text-red-400">*</span>
                          </label>
                          <div className="relative">
                            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                            <input
                              id="signup-phone"
                              type="tel"
                              placeholder="+919876543210"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              required
                              className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {(mode === "signup" ||
                      mode === "complete_profile") && (
                      <LocationSelector
                        ward={ward}
                        onWardChange={setWard}
                        wardLabel={
                          accountType === "coordinator"
                            ? "Requested Ward"
                            : accountType === "worker"
                            ? "Preferred Ward"
                            : "Locality / Ward"
                        }
                        knownWards={wards}
                        address={address}
                        onAddressChange={setAddress}
                        showAddressAndMap={
                          (mode === "signup" || mode === "complete_profile") &&
                          accountType === "resident"
                        }
                        lat={latitude}
                        lng={longitude}
                        onCoordinatesChange={(lat, lng) => {
                          setLatitude(lat);
                          setLongitude(lng);
                        }}
                      />
                    )}

                    {mode !== "complete_profile" ? (
                      <>
                        <div>
                          <label
                            htmlFor="email-input"
                            className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
                          >
                            Email address
                          </label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                            <input
                              id="email-input"
                              type="email"
                              placeholder="you@neighbourhood.org"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              required
                              className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
                            />
                          </div>
                        </div>

                        {mode !== "forgot" && (
                          <div>
                            <div className="mb-1.5 flex items-center justify-between">
                              <label
                                htmlFor="password-input"
                                className="block text-sm font-medium text-[#F5F8FF]"
                              >
                                Password
                              </label>
                              {mode === "login" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMode("forgot");
                                    setError(null);
                                    setMessage(null);
                                  }}
                                  className="cursor-pointer text-xs font-medium text-[#63D8E8] hover:underline"
                                >
                                  Forgot password?
                                </button>
                              )}
                            </div>
                            <div className="relative">
                              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
                              <input
                                id="password-input"
                                type={showPassword ? "text" : "password"}
                                placeholder="••••••••"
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
                                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#A5B4C8] transition-colors hover:bg-[#152C48] hover:text-[#F5F8FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D8BFF] cursor-pointer"
                              >
                                {showPassword ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      className="min-h-[44px] w-full rounded-xl font-semibold"
                      disabled={loading}
                    >
                      {loading ? (
                        <span className="inline-flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Please wait...
                        </span>
                      ) : mode === "login" ? (
                        "Sign In"
                      ) : mode === "signup" ? (
                        "Create Account with Email"
                      ) : mode === "complete_profile" ? (
                        "Complete Registration"
                      ) : (
                        "Send Reset Link"
                      )}
                    </Button>
                  </form>

                  {/* Footer Links */}
                  <div className="space-y-2.5 border-t border-[#263C56] pt-4 text-center text-xs text-[#A5B4C8]">
                    {mode === "login" && (
                      <p>
                        Don&apos;t have an account?{" "}
                        <Link
                          href="/register"
                          className="font-semibold text-[#63D8E8] hover:underline"
                        >
                          Create Account
                        </Link>
                      </p>
                    )}

                    {(mode === "signup" || mode === "forgot") && (
                      <p>
                        Already have an account?{" "}
                        <button
                          type="button"
                          onClick={() => {
                            setMode("login");
                            setError(null);
                            setMessage(null);
                          }}
                          className="cursor-pointer font-semibold text-[#63D8E8] hover:underline"
                        >
                          Back to Sign In
                        </button>
                      </p>
                    )}

                    <Link
                      href="/"
                      className="inline-flex items-center justify-center gap-1 text-[#A5B4C8] transition-colors hover:text-[#F5F8FF]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      Return Home
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
