"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CivicLogo } from "@/components/ui/CivicLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/#how-it-works", label: "How It Works" },
    { href: "/#features", label: "Features" },
    { href: "/#impact", label: "Impact" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#263C56]/80 bg-[#071426]/85 backdrop-blur-xl pt-safe">
      <div className="civic-container flex h-[68px] items-center justify-between gap-4">
        <Link href="/" className="group flex min-w-0 shrink-0 items-center">
          <CivicLogo
            size="md"
            className="transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Modern Pill Desktop Navigation */}
        <nav
          className="hidden items-center gap-1 rounded-full border border-[#263C56]/80 bg-[#0B1F36]/75 p-1.5 shadow-sm backdrop-blur-md lg:flex"
          aria-label="Main navigation"
        >
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium text-[#A5B4C8] transition-all duration-200 hover:bg-[#152C48] hover:text-[#F5F8FF]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
          <ThemeToggle />
          <Link href="/login">
            <Button
              variant="outline"
              size="sm"
              className="min-h-[40px] rounded-xl border-[#263C56] bg-[#0B1F36]/80 px-4 text-[#F5F8FF] hover:border-[#3D8BFF]/60 hover:bg-[#152C48]"
            >
              Sign In
            </Button>
          </Link>
          <Link href="/register">
            <Button
              variant="primary"
              size="sm"
              className="min-h-[40px] rounded-xl px-4 shadow-[0_6px_20px_-4px_rgba(23,105,255,0.45)]"
            >
              Create Account
            </Button>
          </Link>
        </div>

        {/* Mobile / Tablet controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#263C56]/80 bg-[#0B1F36]/80 text-[#F5F8FF] transition-colors hover:border-[#3D8BFF]/50 hover:bg-[#152C48] cursor-pointer"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet navigation */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-[#263C56] bg-[#0B1F36]/98 px-4 py-4 shadow-2xl backdrop-blur-md lg:hidden">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-sm font-medium text-[#A5B4C8] transition-colors hover:bg-[#152C48] hover:text-[#F5F8FF]"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2.5 border-t border-[#263C56] pt-3">
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full min-h-[44px]">
                  Sign In
                </Button>
              </Link>
              <Link href="/register" onClick={() => setMobileOpen(false)}>
                <Button variant="primary" className="w-full min-h-[44px]">
                  Create Account
                </Button>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
