"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
  User,
} from "firebase/auth";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { UserRole } from "@/types/civic";
import { useCivic } from "@/context/CivicContext";

type AuthMode = "login" | "signup" | "phone" | "forgot" | "complete_profile";

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);
  const { wards } = useCivic();
  const [ward, setWard] = useState<string>("");
  const [address, setAddress] = useState("");
  const [pendingGoogleUser, setPendingGoogleUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.clear();
        } catch {
          // ignore
        }
        window.recaptchaVerifier = undefined;
      }
    };
  }, []);

  function validateMandatorySignupFields(): string | null {
    if (!fullName.trim()) {
      return "Please enter your full name.";
    }
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone === "+91" || cleanPhone.length < 8) {
      return "Please enter a valid phone number.";
    }
    if (!ward.trim()) {
      return "Please select your locality / ward.";
    }
    if (!address.trim()) {
      return "Please enter your exact street location / address.";
    }
    return null;
  }

  async function establishServerSession(
    user: User,
    requireProfileCompleteCheck = false
  ): Promise<{ role: UserRole; needsProfileCompletion: boolean }> {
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
      const { role: verifiedRole, needsProfileCompletion } =
        await establishServerSession(cred.user, mode === "login");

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

  async function handleSendOtp() {
    setError(null);
    setMessage(null);
    const formattedPhone = phone.trim();
    if (!formattedPhone.startsWith("+") || formattedPhone.length < 10) {
      setError(
        "Enter phone number with country code (e.g. +919876543210)."
      );
      return;
    }

    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      if (!window.recaptchaVerifier && recaptchaContainerRef.current) {
        window.recaptchaVerifier = new RecaptchaVerifier(
          auth,
          recaptchaContainerRef.current,
          { size: "invisible" }
        );
      }
      const result = await signInWithPhoneNumber(
        auth,
        formattedPhone,
        window.recaptchaVerifier!
      );
      setConfirmationResult(result);
      setMessage("OTP sent! Enter the 6-digit verification code.");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to send OTP. For Spark plan, use Firebase test phone numbers.";
      setError(msg);
      if (window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.clear();
        } catch {
          // ignore
        }
        window.recaptchaVerifier = undefined;
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    if (!confirmationResult || !otp.trim()) {
      setError("Please enter the 6-digit OTP.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const cred = await confirmationResult.confirm(otp.trim());
      const { role: verifiedRole } = await establishServerSession(cred.user);
      router.push(`/${verifiedRole}`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid OTP.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (mode === "phone") {
      if (confirmationResult) {
        await handleVerifyOtp();
      } else {
        await handleSendOtp();
      }
      return;
    }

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
        const { role: verifiedRole } = await establishServerSession(cred.user);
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
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md shadow-md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl">
                {mode === "login" && "Sign in to CivicQue"}
                {mode === "signup" && "Create Resident Account"}
                {mode === "complete_profile" && "Complete Your Profile"}
                {mode === "phone" && "Phone Number Sign In"}
                {mode === "forgot" && "Reset Password"}
              </CardTitle>
              <Badge variant="primary">Secure Auth</Badge>
            </div>
            <CardDescription>
              {mode === "login" &&
                "Access your Resident, Ward Coordinator, or Field Worker workspace."}
              {mode === "signup" &&
                "Fill in your mandatory details below before creating your account with Google or Email."}
              {mode === "complete_profile" &&
                "Enter your mandatory locality and contact details to finish setting up your Resident account."}
              {mode === "phone" &&
                "Sign in quickly using your mobile number and OTP."}
              {mode === "forgot" &&
                "Enter your email address to receive a password reset link."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                {message}
              </div>
            )}

            {/* Direct Google & Phone login (Login mode only) */}
            {mode === "login" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full min-h-[44px] flex items-center justify-center gap-2"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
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

                <Button
                  type="button"
                  variant="outline"
                  className="w-full min-h-[44px]"
                  onClick={() => {
                    setMode("phone");
                    setError(null);
                    setMessage(null);
                  }}
                  disabled={loading}
                >
                  Continue with Phone Number (OTP)
                </Button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="mx-3 shrink text-xs text-slate-400">or</span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {(mode === "signup" || mode === "complete_profile") && (
                <>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">
                      Account Type:
                    </span>{" "}
                    Resident / Citizen{" "}
                    <span className="text-slate-500">
                      (Staff roles are assigned by an administrator)
                    </span>
                  </div>

                  <Input
                    label="Full Name *"
                    type="text"
                    placeholder="Ananya Sharma"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />

                  <Input
                    label="Phone Number *"
                    type="tel"
                    placeholder="+919876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </>
              )}

              {(mode === "signup" ||
                mode === "phone" ||
                mode === "complete_profile") && (
                <div>
                  <label
                    htmlFor="ward-select"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Locality / Ward *
                  </label>
                  <select
                    id="ward-select"
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#166534] focus:outline-none focus:ring-2 focus:ring-[#166534]/20"
                  >
                    {wards.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(mode === "signup" || mode === "complete_profile") && (
                <Input
                  label="Exact Location / Street Address *"
                  type="text"
                  placeholder="House 14, Oak Street, Near Metro Gate 2"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                />
              )}

              {mode === "signup" && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full min-h-[44px] flex items-center justify-center gap-2"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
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
                    Create Account with Google
                  </Button>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="mx-3 shrink text-xs text-slate-400">
                      or use email & password
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>
                </>
              )}

              {mode === "phone" ? (
                <>
                  <Input
                    label="Phone Number (with country code)"
                    type="tel"
                    placeholder="+919876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={Boolean(confirmationResult)}
                    required
                  />
                  {confirmationResult && (
                    <Input
                      label="6-Digit OTP Code"
                      type="text"
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      required
                    />
                  )}
                </>
              ) : mode !== "complete_profile" ? (
                <>
                  <Input
                    label="Email address"
                    type="email"
                    placeholder="you@neighbourhood.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  {mode !== "forgot" && (
                    <Input
                      label="Password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                  )}
                </>
              ) : null}

              <div ref={recaptchaContainerRef} />

              <Button
                type="submit"
                variant="primary"
                className="w-full min-h-[44px]"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                  ? "Sign In"
                  : mode === "signup"
                  ? "Create Account with Email"
                  : mode === "complete_profile"
                  ? "Complete Registration"
                  : mode === "phone"
                  ? confirmationResult
                    ? "Verify OTP & Sign In"
                    : "Send OTP"
                  : "Send Reset Link"}
              </Button>
            </form>

            <div className="space-y-2 pt-2 text-center text-xs text-slate-600">
              {mode === "login" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError(null);
                      setMessage(null);
                    }}
                    className="block w-full font-medium text-[#166534] hover:underline cursor-pointer"
                  >
                    Forgot your password?
                  </button>
                  <p>
                    New to CivicQue?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signup");
                        setError(null);
                        setMessage(null);
                      }}
                      className="font-semibold text-[#166534] hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </p>
                </>
              )}

              {(mode === "signup" || mode === "forgot" || mode === "phone") && (
                <p>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setConfirmationResult(null);
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-semibold text-[#166534] hover:underline cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </p>
              )}

              <Link
                href="/"
                className="block text-slate-500 hover:text-slate-800"
              >
                Return home
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
