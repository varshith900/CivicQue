"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardCheck,
  Home,
  Leaf,
  LogOut,
  Menu,
  PlusCircle,
  Shield,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { useCivic } from "@/context/CivicContext";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { UserRole } from "@/types/civic";

const ROLE_META: Record<
  UserRole,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  resident: { label: "Resident", icon: Users },
  coordinator: { label: "Ward Coordinator", icon: Shield },
  worker: { label: "Field Worker", icon: Wrench },
};

export function DashboardShell({
  role,
  children,
}: {
  role: UserRole;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser } = useCivic();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const RoleIcon = ROLE_META[role].icon;

  async function handleLogout() {
    try {
      await fetch("/api/session", { method: "DELETE" });
    } catch {
      // continue client sign-out
    }
    try {
      await signOut(getFirebaseAuth());
    } catch {
      // ignore if firebase not initialized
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
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#166534] text-white">
              <Leaf className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold text-slate-900">
              Civic<span className="text-[#166534]">Que</span>
            </span>
          </Link>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4">
          <div className="space-y-6">
            <div>
              <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Workspace
              </p>
              <div className="mt-2 flex items-center gap-3 rounded-lg bg-green-50 px-3 py-2.5 text-sm font-medium text-[#166534]">
                <RoleIcon className="h-4 w-4" />
                <span>{ROLE_META[role].label}</span>
              </div>
              {currentUser && (
                <div className="mt-2 px-3 text-xs text-slate-500">
                  <p className="font-medium text-slate-700 truncate">
                    {currentUser.fullName}
                  </p>
                  {currentUser.wardName && (
                    <p className="truncate">{currentUser.wardName}</p>
                  )}
                </div>
              )}
            </div>

            <div>
              <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Quick Links
              </p>
              <nav className="mt-2 space-y-1" aria-label="Dashboard navigation">
                {role === "resident" && (
                  <Link
                    href="/report"
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      pathname === "/report"
                        ? "bg-green-50 text-[#166534]"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <PlusCircle className="h-4 w-4 text-[#166534]" />
                    Report Issue
                  </Link>
                )}
                <Link
                  href="/"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    pathname === "/"
                      ? "bg-green-50 text-[#166534]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Home className="h-4 w-4" />
                  Landing Page
                </Link>
                <Link
                  href="/about"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    pathname === "/about"
                      ? "bg-green-50 text-[#166534]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <ClipboardCheck className="h-4 w-4" />
                  About CivicQue
                </Link>
              </nav>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#166534] text-white">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="font-bold text-slate-900">CivicQue</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="rounded-md bg-green-50 px-2 py-1 text-xs font-medium text-[#166534]">
            {ROLE_META[role].label}
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav className="space-y-1" aria-label="Mobile dashboard navigation">
            {role === "resident" && (
              <Link
                href="/report"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <PlusCircle className="h-4 w-4 text-[#166534]" />
                Report Issue
              </Link>
            )}
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Home className="h-4 w-4" />
              Landing Page
            </Link>
            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ClipboardCheck className="h-4 w-4" />
              About CivicQue
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-x-hidden p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}
