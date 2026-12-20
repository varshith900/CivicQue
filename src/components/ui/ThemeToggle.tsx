"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
      title={isLight ? "Switch to dark mode" : "Switch to light mode"}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#263C56] bg-[#10243D]/85 text-[#F5F8FF] transition-all duration-200 hover:border-[#3D8BFF]/60 hover:bg-[#152C48] active:scale-95 cursor-pointer ${className}`}
    >
      {isLight ? (
        <Moon className="h-4 w-4 text-[#1769FF]" />
      ) : (
        <Sun className="h-4 w-4 text-[#E6B65C]" />
      )}
    </button>
  );
}
