import React from "react";
import Link from "next/link";
import { Leaf } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#166534] text-white">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold text-slate-900">CivicQue</span>
          <span className="text-xs text-slate-500">
            — Neighbourhood-First Civic Sanitation
          </span>
        </div>

        <div className="flex items-center gap-6 text-sm text-slate-500">
          <Link href="/report" className="hover:text-[#166534]">
            Report Issue
          </Link>
          <Link href="/dashboard" className="hover:text-[#166534]">
            Dashboard
          </Link>
          <Link href="/about" className="hover:text-[#166534]">
            About
          </Link>
          <Link href="/login" className="hover:text-[#166534]">
            Login
          </Link>
        </div>
      </div>
    </footer>
  );
}
