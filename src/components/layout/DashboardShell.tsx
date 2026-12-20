"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Settings,
  Shield,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { useCivic } from "@/context/CivicContext";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { UserRole } from "@/types/civic";
import { CivicLogo } from "@/components/ui/CivicLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_META: Record<
  UserRole,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  resident: { label: "Resident", icon: Users },
  coordinator: { label: "Ward Coordinator", icon: Shield },
  worker: { label: "Field Worker", icon: Wrench },
};

const ROLE_NAV: Record<UserRole, NavItem[]> = {
  resident: [
    { id: "overview", label: "Overview", href: "/resident", icon: LayoutDashboard },
    { id: "report", label: "Report an Issue", href: "/report", icon: PlusCircle },
    { id: "complaints", label: "My Complaints", href: "/resident#my-reports", icon: FileText },
    { id: "notifications", label: "Notifications", href: "/resident#neighbourhood-feed", icon: Bell },
    { id: "profile", label: "Profile", href: "/resident/profile", icon: User },
    { id: "settings", label: "Settings", href: "/resident/settings", icon: Settings },
  ],
  coordinator: [
    { id: "overview", label: "Overview", href: "/coordinator", icon: LayoutDashboard },
    { id: "complaints", label: "Complaint Management", href: "/coordinator#dispatch", icon: ClipboardList },
    { id: "dispatch", label: "Dispatch & Assignments", href: "/coordinator#dispatch", icon: Users },
    { id: "verification", label: "Verification", href: "/coordinator#verification", icon: CheckCircle2 },
    { id: "map", label: "Ward Map", href: "/coordinator#map", icon: MapPin },
    { id: "workers", label: "Workers", href: "/coordinator#workers", icon: Wrench },
    { id: "notifications", label: "Notifications", href: "/coordinator#notifications", icon: Bell },
    { id: "profile", label: "Profile", href: "/coordinator/profile", icon: User },
    { id: "settings", label: "Settings", href: "/coordinator/settings", icon: Settings },
  ],
  worker: [
    { id: "overview", label: "Overview", href: "/worker", icon: LayoutDashboard },
    { id: "tasks", label: "My Assigned Tasks", href: "/worker#tasks", icon: ClipboardList },
    { id: "history", label: "Task History", href: "/worker#history", icon: History },
    { id: "map", label: "Map & Navigation", href: "/worker#map", icon: Navigation },
    { id: "notifications", label: "Notifications", href: "/worker#notifications", icon: Bell },
    { id: "profile", label: "Profile", href: "/worker/profile", icon: User },
    { id: "settings", label: "Settings", href: "/worker/settings", icon: Settings },
  ],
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [activeItemId, setActiveItemId] = useState("overview");

  const RoleIcon = ROLE_META[role].icon;
  const navItems = ROLE_NAV[role];
  const displayName = currentUser?.fullName || ROLE_META[role].label;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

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
    <div className="flex min-h-screen flex-col bg-[#071426] text-[#F5F8FF] md:flex-row">
      {/* Desktop Vertical Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#263C56] bg-[#0B1F36] transition-all duration-200 md:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#263C56] px-4">
          <Link href={`/${role}`} className="flex min-w-0 items-center">
            <CivicLogo size="sm" showText={!collapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#A5B4C8] transition-colors hover:bg-[#152C48] hover:text-[#F5F8FF] cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* User Profile Section */}
        <div className="border-b border-[#263C56] p-3.5">
          <div
            className={`flex items-center gap-3 rounded-xl border border-[#263C56] bg-[#10243D] p-2.5 ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#1769FF] to-[#13B8A6] text-xs font-bold text-[#F5F8FF]">
              {initials || <RoleIcon className="h-4 w-4" />}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#F5F8FF]">
                  {displayName}
                </p>
                <p className="truncate text-[11px] font-medium text-[#63D8E8]">
                  {ROLE_META[role].label}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Role Navigation */}
        <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
          <nav className="space-y-1" aria-label={`${ROLE_META[role].label} navigation`}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isRouteActive =
                item.href === pathname ||
                (item.id === activeItemId && item.href.startsWith(`/${role}`));
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveItemId(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    collapsed ? "justify-center" : ""
                  } ${
                    isRouteActive
                      ? "border border-[#3D8BFF]/35 bg-[#1769FF]/15 text-[#F5F8FF]"
                      : "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
                  }`}
                >
                  {isRouteActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#63D8E8]" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isRouteActive ? "text-[#63D8E8]" : "text-[#A5B4C8] group-hover:text-[#F5F8FF]"
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? "Sign Out" : undefined}
            className={`mt-4 flex min-h-[42px] w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-sm font-medium text-[#A5B4C8] transition-colors hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300 cursor-pointer ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#263C56] bg-[#0B1F36]/95 px-4 backdrop-blur-md md:hidden pt-safe">
        <Link href={`/${role}`} className="flex min-w-0 shrink-0 items-center">
          <CivicLogo size="sm" />
        </Link>

        <div className="flex min-w-0 items-center gap-2">
          <ThemeToggle />
          <span className="max-w-[110px] truncate rounded-full border border-[#3D8BFF]/30 bg-[#1769FF]/15 px-2.5 py-1 text-xs font-medium text-[#63D8E8]">
            {ROLE_META[role].label}
          </span>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open navigation drawer"
            aria-expanded={mobileDrawerOpen}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#263C56] bg-[#10243D] text-[#F5F8FF] hover:bg-[#152C48] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Out Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#040B16]/75 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#263C56] bg-[#0B1F36] shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-[#263C56] px-4 pt-safe">
              <CivicLogo size="sm" />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation drawer"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-[#263C56] p-4">
              <div className="flex items-center gap-3 rounded-xl border border-[#263C56] bg-[#10243D] p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#1769FF] to-[#13B8A6] text-xs font-bold text-[#F5F8FF]">
                  {initials || <RoleIcon className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F5F8FF]">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-[#63D8E8]">
                    {ROLE_META[role].label}
                  </p>
                </div>
              </div>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeItemId;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      setActiveItemId(item.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "border border-[#3D8BFF]/35 bg-[#1769FF]/15 text-[#F5F8FF]"
                        : "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#63D8E8]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-[#263C56] p-3 pb-safe">
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-red-300 hover:bg-red-500/10 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-x-clip bg-[radial-gradient(ellipse_at_top_right,_rgba(23,105,255,0.08),_transparent_55%)] p-4 pb-safe sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-[1400px]">{children}</div>
      </main>
    </div>
  );
}
