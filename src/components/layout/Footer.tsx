import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { CivicLogo } from "@/components/ui/CivicLogo";

export function Footer() {
  return (
    <footer className="border-t border-[#263C56] bg-[#0B1F36] pb-safe">
      <div className="civic-container py-12 lg:py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="space-y-4 lg:col-span-5">
            <Link href="/" className="inline-flex items-center">
              <CivicLogo size="md" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-[#A5B4C8]">
              Neighbourhood-first civic sanitation platform connecting citizens,
              ward coordinators, and field crews with transparent tracking and
              photo-verified cleanups.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#263C56] bg-[#10243D] px-3 py-1 text-xs font-medium text-[#63D8E8]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#13B8A6]" />
              Verified Municipal Operations
            </div>
          </div>

          {/* Platform Links */}
          <div className="space-y-3 lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F5F8FF]">
              Platform
            </p>
            <ul className="space-y-2.5 text-sm text-[#A5B4C8]">
              <li>
                <Link href="/" className="transition-colors hover:text-[#63D8E8]">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/#how-it-works"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link
                  href="/#features"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  Features
                </Link>
              </li>
              <li>
                <Link
                  href="/#impact"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  Impact
                </Link>
              </li>
            </ul>
          </div>

          {/* Operations Links */}
          <div className="space-y-3 lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F5F8FF]">
              Operations
            </p>
            <ul className="space-y-2.5 text-sm text-[#A5B4C8]">
              <li>
                <Link
                  href="/report"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  Report an Issue
                </Link>
              </li>
              <li>
                <Link
                  href="/analytics"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  Ward Analytics
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  About CivicQue
                </Link>
              </li>
            </ul>
          </div>

          {/* Account Links */}
          <div className="space-y-3 lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F5F8FF]">
              Get Started
            </p>
            <ul className="space-y-2.5 text-sm text-[#A5B4C8]">
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  Sign In
                </Link>
              </li>
              <li>
                <Link
                  href="/register"
                  className="transition-colors hover:text-[#63D8E8]"
                >
                  Create Account
                </Link>
              </li>
            </ul>
            <p className="pt-1 text-xs text-[#A5B4C8]/80">
              Available for Residents, Ward Coordinators, and Field Workers.
            </p>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#263C56] pt-6 text-xs text-[#A5B4C8] sm:flex-row">
          <p>&copy; 2026 CivicQue. All rights reserved.</p>
          <p>Built for cleaner, accountable neighbourhoods.</p>
        </div>
      </div>
    </footer>
  );
}
