"use client";

import React from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Home,
  PlusCircle,
  Shield,
  Users,
  Wrench,
} from "lucide-react";
import { useCivic } from "@/context/CivicContext";
import { UserRole } from "@/types/civic";
import { ResidentDashboard } from "@/components/dashboard/ResidentDashboard";
import { CoordinatorDashboard } from "@/components/dashboard/CoordinatorDashboard";
import { WorkerDashboard } from "@/components/dashboard/WorkerDashboard";
import { CivicLogo } from "@/components/ui/CivicLogo";

const roleItems: {
  id: UserRole;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "resident", label: "Resident", icon: Users },
  { id: "coordinator", label: "Ward Coordinator", icon: Shield },
  { id: "worker", label: "Field Worker", icon: Wrench },
];

export default function DashboardPage() {
  const { role, setRole } = useCivic();

  return (
    <div className="flex min-h-screen flex-col bg-[#071426] text-[#F5F8FF] md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#263C56] bg-[#0B1F36] md:flex">
        <div className="flex h-16 items-center border-b border-[#263C56] px-5">
          <Link href="/" className="flex items-center">
            <CivicLogo size="sm" />
          </Link>
        </div>

        <div className="flex-1 space-y-6 p-4">
          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#A5B4C8]/80">
              Switch Role View
            </p>
            <nav className="mt-2 space-y-1">
              {roleItems.map((item) => {
                const Icon = item.icon;
                const active = role === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRole(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? "border border-[#3D8BFF]/35 bg-[#1769FF]/20 text-[#63D8E8]"
                        : "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#A5B4C8]/80">
              Quick Links
            </p>
            <nav className="mt-2 space-y-1">
              <Link
                href="/report"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
              >
                <PlusCircle className="h-4 w-4 text-[#13B8A6]" />
                Report Issue
              </Link>
              <Link
                href="/"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
              >
                <Home className="h-4 w-4" />
                Landing Page
              </Link>
              <Link
                href="/about"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF]"
              >
                <ClipboardCheck className="h-4 w-4" />
                About CivicQue
              </Link>
            </nav>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#263C56] bg-[#0B1F36]/95 px-4 backdrop-blur-md md:hidden pt-safe">
        <Link href="/" className="flex items-center">
          <CivicLogo size="sm" />
        </Link>

        <select
          aria-label="Select user role"
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="h-9 rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 py-1 text-xs font-medium leading-tight text-[#F5F8FF]"
        >
          <option value="resident">Resident</option>
          <option value="coordinator">Coordinator</option>
          <option value="worker">Field Worker</option>
        </select>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-x-clip px-4 py-6 pb-24 sm:px-6 lg:px-8 md:pb-8">
        {role === "resident" && <ResidentDashboard />}
        {role === "coordinator" && <CoordinatorDashboard />}
        {role === "worker" && <WorkerDashboard />}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-[#263C56] bg-[#0B1F36]/95 backdrop-blur-md md:hidden pb-safe">
        {roleItems.map((item) => {
          const Icon = item.icon;
          const active = role === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setRole(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                active ? "text-[#63D8E8]" : "text-[#A5B4C8]"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label.split(" ")[0]}
            </button>
          );
        })}
        <Link
          href="/report"
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#13B8A6]"
        >
          <PlusCircle className="h-5 w-5" />
          Report
        </Link>
      </nav>
    </div>
  );
}
