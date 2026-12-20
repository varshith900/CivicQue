"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { sendPasswordResetEmail, signOut } from "firebase/auth";
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  MapPin,
  Moon,
  Save,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { useCivic } from "@/context/CivicContext";
import { useTheme } from "@/context/ThemeContext";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { UserRole } from "@/types/civic";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { LocationSelector } from "@/components/location/LocationSelector";

export function AccountProfileCard({ role }: { role: UserRole }) {
  const { currentUser, wards, updateUserProfile, addToast } = useCivic();

  const [fullName, setFullName] = useState(currentUser?.fullName ?? "");
  const [phone, setPhone] = useState(currentUser?.phone ?? "");
  const [wardName, setWardName] = useState(currentUser?.wardName ?? "");
  const [address, setAddress] = useState(currentUser?.address ?? "");
  const [latitude, setLatitude] = useState<number | null>(
    currentUser?.latitude ?? null
  );
  const [longitude, setLongitude] = useState<number | null>(
    currentUser?.longitude ?? null
  );
  const [saving, setSaving] = useState(false);
  if (!currentUser) return null;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      addToast({
        title: "Name required",
        description: "Please enter your full name.",
        variant: "warning",
      });
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        wardName: wardName.trim(),
        address: role === "resident" ? address.trim() : undefined,
        latitude: role === "resident" ? latitude : undefined,
        longitude: role === "resident" ? longitude : undefined,
      });
    } catch (err) {
      addToast({
        title: "Could not save profile",
        description:
          err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F8FF]">
          Profile &amp; Location
        </h1>
        <p className="mt-1 text-sm text-[#A5B4C8]">
          Manage your account details and saved{" "}
          {role === "resident" ? "locality & street address" : "assigned ward"}.
        </p>
      </div>

      <Card id="profile">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-[#63D8E8]" />
            Account Information
          </CardTitle>
          <CardDescription>
            Changes are saved directly to your CivicQue profile.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                label="Phone Number"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
              />
            </div>

            <div className="rounded-xl border border-[#263C56] bg-[#0B1F36] px-3.5 py-2.5 text-xs text-[#A5B4C8]">
              <span className="font-semibold text-[#F5F8FF]">Email:</span>{" "}
              {currentUser.email || "—"} &bull;{" "}
              <span className="font-semibold text-[#F5F8FF]">Role:</span>{" "}
              <span className="capitalize text-[#63D8E8]">{currentUser.role}</span>
            </div>

            <LocationSelector
              ward={wardName}
              onWardChange={setWardName}
              wardLabel={role === "resident" ? "Locality / Ward" : "Ward"}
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

            <Button
              type="submit"
              disabled={saving}
              leftIcon={<Save className="h-4 w-4" />}
              className="min-h-[44px] w-full sm:w-auto"
            >
              {saving ? "Saving..." : "Save Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function AccountSettingsCard() {
  const router = useRouter();
  const { currentUser, addToast } = useCivic();
  const { theme, toggleTheme } = useTheme();
  const [sendingReset, setSendingReset] = useState(false);

  if (!currentUser) return null;

  async function handlePasswordReset() {
    if (!currentUser?.email) return;
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), currentUser.email);
      addToast({
        title: "Password reset email sent",
        description: `Check ${currentUser.email} for the reset link.`,
        variant: "success",
      });
    } catch (err) {
      addToast({
        title: "Reset email failed",
        description:
          err instanceof Error ? err.message : "Could not send reset email.",
        variant: "error",
      });
    } finally {
      setSendingReset(false);
    }
  }

  async function handleSignOut() {
    try {
      await fetch("/api/session", { method: "DELETE" });
    } catch {
      // continue
    }
    try {
      await signOut(getFirebaseAuth());
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem("civicque_active_user");
    } catch {
      // ignore
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F8FF]">Account Settings</h1>
        <p className="mt-1 text-sm text-[#A5B4C8]">
          Customize your display theme, security, and session.
        </p>
      </div>

      {/* Settings */}
      <Card id="settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#13B8A6]" />
            Preferences &amp; Security
          </CardTitle>
          <CardDescription>
            Manage your theme, password reset, and active session.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Theme Preference */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4">
            <div>
              <p className="text-sm font-semibold text-[#F5F8FF]">
                Appearance
              </p>
              <p className="text-xs text-[#A5B4C8]">
                Currently using{" "}
                <strong className="text-[#63D8E8]">
                  {theme === "light" ? "Light Mode" : "Dark Mode"}
                </strong>
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              leftIcon={
                theme === "light" ? (
                  <Moon className="h-4 w-4 text-[#1769FF]" />
                ) : (
                  <Sun className="h-4 w-4 text-[#E6B65C]" />
                )
              }
            >
              {theme === "light" ? "Switch to Dark" : "Switch to Light"}
            </Button>
          </div>

          {/* Password Reset */}
          {currentUser.email && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-[#F5F8FF]">
                  Password &amp; Security
                </p>
                <p className="text-xs text-[#A5B4C8]">
                  Send a password reset link to {currentUser.email}.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={sendingReset}
                onClick={handlePasswordReset}
                leftIcon={<KeyRound className="h-4 w-4 text-[#63D8E8]" />}
                className="shrink-0"
              >
                {sendingReset ? "Sending..." : "Reset Password"}
              </Button>
            </div>
          )}

          {/* Location Summary */}
          <div className="flex items-start gap-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4 text-xs text-[#A5B4C8]">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#13B8A6]" />
            <div>
              <p className="font-semibold text-[#F5F8FF]">Saved Location</p>
              <p className="mt-0.5">
                {currentUser.wardName || "No ward set"}
                {currentUser.address ? ` — ${currentUser.address}` : ""}
              </p>
            </div>
          </div>

          {/* Sign Out */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-red-400/30 bg-red-500/10 p-4">
            <div>
              <p className="text-sm font-semibold text-[#F5F8FF]">Session</p>
              <p className="text-xs text-[#A5B4C8]">
                Sign out of your CivicQue account on this device.
              </p>
            </div>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={handleSignOut}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
