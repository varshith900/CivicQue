"use client";

import React from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Home,
  Leaf,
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
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";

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

        <div className="flex-1 space-y-6 p-4">
          <div>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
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
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-green-50 text-[#166534]"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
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
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Links
            </p>
            <nav className="mt-2 space-y-1">
              <Link
                href="/report"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <PlusCircle className="h-4 w-4 text-[#166534]" />
                Report Issue
              </Link>
              <Link
                href="/"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Home className="h-4 w-4" />
                Landing Page
              </Link>
              <Link
                href="/about"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <ClipboardCheck className="h-4 w-4" />
                About CivicQue
              </Link>
            </nav>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <LanguageSwitcher className="w-full" />
          </div>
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

        <select
          aria-label="Select user role"
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
        >
          <option value="resident">Resident</option>
          <option value="coordinator">Coordinator</option>
          <option value="worker">Field Worker</option>
        </select>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 md:pb-8">
        {role === "resident" && <ResidentDashboard />}
        {role === "coordinator" && <CoordinatorDashboard />}
        {role === "worker" && <WorkerDashboard />}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-slate-200 bg-white md:hidden">
        {roleItems.map((item) => {
          const Icon = item.icon;
          const active = role === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setRole(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-[#166534]" : "text-slate-500"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label.split(" ")[0]}
            </button>
          );
        })}
        <Link
          href="/report"
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#166534]"
        >
          <PlusCircle className="h-5 w-5" />
          Report
        </Link>
      </nav>
    </div>
  );
}
