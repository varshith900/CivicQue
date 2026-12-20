"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CivicLogo } from "@/components/ui/CivicLogo";

interface OverviewData {
  metrics: {
    totalResidents: number;
    activeCoordinators: number;
    activeWorkers: number;
    pendingApplications: number;
    totalComplaints: number;
    openComplaints: number;
    completedComplaints: number;
    complaintsByWard: Record<string, number>;
  };
  pendingApplications: Array<{
    id: string;
    fullName?: string;
    email?: string;
    phone?: string;
    requestedRole?: string;
    organization?: string;
    staffId?: string;
    ward?: string;
    createdAt?: string;
  }>;
  staffUsers: Array<{
    id: string;
    fullName?: string;
    email?: string;
    role?: string;
    ward?: string;
    staffStatus?: string;
  }>;
  wards: Array<{
    id: string;
    name?: string;
    code?: string;
    localities?: string[];
    active?: boolean;
  }>;
  auditLogs: Array<{
    id: string;
    action?: string;
    actorEmail?: string;
    targetUid?: string;
    wardName?: string;
    reason?: string | null;
    createdAt?: string;
  }>;
}

export function AdminControlCentre({ adminEmail }: { adminEmail: string }) {
  const router = useRouter();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [wardName, setWardName] = useState("");
  const [wardCode, setWardCode] = useState("");
  const [wardLocalities, setWardLocalities] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("overview");

  async function handleLogout() {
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
    router.push("/login");
    router.refresh();
  }

  const adminNav = [
    { id: "overview", label: "Overview", href: "#overview", icon: LayoutDashboard },
    { id: "approvals", label: "Staff Approvals", href: "#approvals", icon: ShieldCheck },
    { id: "wards", label: "Ward Management", href: "#wards", icon: MapPin },
    { id: "users", label: "User Management", href: "#approvals", icon: Users },
    { id: "analytics", label: "Platform Analytics", href: "/analytics", icon: BarChart3 },
    { id: "logs", label: "Activity Logs", href: "#audit-logs", icon: FileText },
    { id: "settings", label: "Settings", href: "#overview", icon: Settings },
  ];

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview");
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load overview.");
      }
      setData(json as OverviewData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleStaffAction(
    uid: string,
    action: "approve" | "reject" | "suspend" | "reactivate",
    ward?: string
  ) {
    let reason = "";
    if (action === "reject") {
      const input = window.prompt("Enter mandatory rejection reason:");
      if (!input || !input.trim()) return;
      reason = input.trim();
    }
    setBusyId(uid);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid, action, ward, reason }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Action failed.");
      }
      await loadOverview();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateWard(e: React.FormEvent) {
    e.preventDefault();
    if (!wardName.trim() || !wardCode.trim()) return;
    setBusyId("create-ward");
    try {
      const res = await fetch("/api/admin/wards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: wardName.trim(),
          code: wardCode.trim(),
          localities: wardLocalities.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to create ward.");
      }
      setWardName("");
      setWardCode("");
      setWardLocalities("");
      await loadOverview();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Failed to create ward.");
    } finally {
      setBusyId(null);
    }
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
          <Link href="/admin" className="flex min-w-0 items-center">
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

        <div className="border-b border-[#263C56] p-3.5">
          <div
            className={`flex items-center gap-3 rounded-xl border border-[#263C56] bg-[#10243D] p-2.5 ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#1769FF] to-[#13B8A6] text-xs font-bold text-[#F5F8FF]">
              AD
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#F5F8FF]">
                  {adminEmail}
                </p>
                <p className="truncate text-[11px] font-medium text-[#63D8E8]">
                  Administrator
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
          <nav className="space-y-1" aria-label="Administrator navigation">
            {adminNav.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveNav(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    collapsed ? "justify-center" : ""
                  } ${
                    active
                      ? "border border-[#3D8BFF]/35 bg-[#1769FF]/15 text-[#F5F8FF]"
                      : "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#63D8E8]" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[#63D8E8]" : "text-[#A5B4C8] group-hover:text-[#F5F8FF]"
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
        <Link href="/admin" className="flex min-w-0 shrink-0 items-center">
          <CivicLogo size="sm" />
        </Link>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadOverview}
            disabled={loading}
            aria-label="Refresh admin data"
            className="h-9 px-2.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open administrator menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#263C56] bg-[#10243D] text-[#F5F8FF] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Out Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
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
                aria-label="Close administrator menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A5B4C8] hover:bg-[#152C48] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {adminNav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileDrawerOpen(false);
                    }}
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
                  >
                    <Icon className="h-4 w-4 text-[#63D8E8]" />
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

      <main className="min-w-0 flex-1 overflow-x-clip p-4 pb-safe sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-[1400px] space-y-8">
          <div className="hidden items-center justify-between md:flex">
            <div>
              <h1 className="text-2xl font-bold text-[#F5F8FF]">
                Administrator Control Centre
              </h1>
              <p className="text-xs text-[#A5B4C8]">{adminEmail}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadOverview}
              disabled={loading}
              className="min-h-[40px]"
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        {error && (
          <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading && !data ? (
          <div className="flex items-center justify-center py-20 text-sm text-[#A5B4C8]">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#3D8BFF]" />
            Loading live Firestore metrics...
          </div>
        ) : data ? (
          <>
            {/* Platform Overview Metrics */}
            <section id="overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "Registered Residents",
                  value: data.metrics.totalResidents,
                  icon: Users,
                  accent: "text-[#3D8BFF]",
                },
                {
                  label: "Pending Applications",
                  value: data.metrics.pendingApplications,
                  icon: ShieldCheck,
                  accent: "text-[#E6B65C]",
                },
                {
                  label: "Open Complaints",
                  value: data.metrics.openComplaints,
                  icon: Activity,
                  accent: "text-[#63D8E8]",
                },
                {
                  label: "Completed Complaints",
                  value: data.metrics.completedComplaints,
                  icon: CheckCircle2,
                  accent: "text-[#34D399]",
                },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.label}
                    className="rounded-2xl border border-[#263C56] bg-[#10243D] p-5 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-[#A5B4C8]">
                        {m.label}
                      </p>
                      <Icon className={`h-4 w-4 ${m.accent}`} />
                    </div>
                    <p className="mt-2 text-3xl font-bold tabular-nums text-[#F5F8FF]">
                      {m.value}
                    </p>
                  </div>
                );
              })}
            </section>

            {/* Pending Staff Applications */}
            <section id="approvals" className="rounded-2xl border border-[#263C56] bg-[#10243D] p-6 shadow-[var(--shadow-card)]">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#F5F8FF]">
                  Pending Staff Applications ({data.pendingApplications.length})
                </h2>
                <Badge variant="warning">Approval Required</Badge>
              </div>
              {data.pendingApplications.length === 0 ? (
                <p className="text-sm text-[#A5B4C8]">
                  No pending staff applications.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.pendingApplications.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-[#263C56] bg-[#0B1F36] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1 text-xs">
                        <p className="text-sm font-semibold text-[#F5F8FF]">
                          {app.fullName || "Applicant"}{" "}
                          <span className="font-normal text-[#A5B4C8]">
                            ({app.email})
                          </span>
                        </p>
                        <p className="text-[#A5B4C8]">
                          Requested:{" "}
                          <strong className="text-[#63D8E8]">
                            {app.requestedRole}
                          </strong>{" "}
                          · Ward: {app.ward || "—"} · Org:{" "}
                          {app.organization || "—"} · ID: {app.staffId || "—"}
                        </p>
                        <p className="text-[#A5B4C8]">
                          Phone: {app.phone || "—"}
                        </p>
                      </div>
                      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:shrink-0">
                        <Button
                          size="sm"
                          variant="primary"
                          className="min-h-[42px] w-full sm:min-h-[36px] sm:w-auto"
                          disabled={busyId === app.id}
                          onClick={() =>
                            handleStaffAction(app.id, "approve", app.ward)
                          }
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="min-h-[42px] w-full border-red-400/40 text-red-300 hover:bg-red-500/15 sm:min-h-[36px] sm:w-auto"
                          disabled={busyId === app.id}
                          onClick={() => handleStaffAction(app.id, "reject")}
                        >
                          <XCircle className="mr-1 h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Ward Management */}
            <section id="wards" className="rounded-2xl border border-[#263C56] bg-[#10243D] p-6 shadow-[var(--shadow-card)]">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-[#F5F8FF]">
                <MapPin className="h-5 w-5 text-[#63D8E8]" />
                Ward Management
              </h2>
              <form
                onSubmit={handleCreateWard}
                className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
              >
                <input
                  type="text"
                  placeholder="Ward Name (e.g. Ward 12)"
                  value={wardName}
                  onChange={(e) => setWardName(e.target.value)}
                  required
                  className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65"
                />
                <input
                  type="text"
                  placeholder="Code (e.g. W12)"
                  value={wardCode}
                  onChange={(e) => setWardCode(e.target.value)}
                  required
                  className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65"
                />
                <input
                  type="text"
                  placeholder="Localities (comma separated)"
                  value={wardLocalities}
                  onChange={(e) => setWardLocalities(e.target.value)}
                  className="h-10 rounded-xl border border-[#263C56] bg-[#0B1F36] px-3 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65"
                />
                <Button
                  type="submit"
                  className="h-10"
                  disabled={busyId === "create-ward"}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Create Ward
                </Button>
              </form>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.wards.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-4 text-xs"
                  >
                    <p className="text-sm font-semibold text-[#F5F8FF]">
                      {w.name}{" "}
                      <span className="text-[#63D8E8]">({w.code})</span>
                    </p>
                    <p className="mt-1 text-[#A5B4C8]">
                      Status:{" "}
                      <span
                        className={
                          w.active === false
                            ? "text-red-300"
                            : "text-[#34D399]"
                        }
                      >
                        {w.active === false ? "Inactive" : "Active"}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Audit Trail */}
            <section id="audit-logs" className="rounded-2xl border border-[#263C56] bg-[#10243D] p-6 shadow-[var(--shadow-card)]">
              <h2 className="mb-4 text-lg font-bold text-[#F5F8FF]">
                Recent Audit Trail
              </h2>
              {data.auditLogs.length === 0 ? (
                <p className="text-sm text-[#A5B4C8]">
                  No administrative actions recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-[#263C56] text-xs">
                  {data.auditLogs.map((log) => (
                    <li
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <span className="text-[#A5B4C8]">
                        <strong className="text-[#63D8E8]">{log.action}</strong>{" "}
                        by {log.actorEmail}
                        {log.reason ? ` — Reason: ${log.reason}` : ""}
                      </span>
                      <span className="text-[#A5B4C8]/80">
                        {log.createdAt
                          ? new Date(log.createdAt).toLocaleString()
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
        </div>
      </main>
    </div>
  );
}
