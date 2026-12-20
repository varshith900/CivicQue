import React from "react";
import Image from "next/image";

interface CivicLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "h-8 w-8 rounded-lg p-1", px: 28, text: "text-lg" },
  md: { box: "h-9 w-9 rounded-xl p-1", px: 32, text: "text-xl" },
  lg: { box: "h-11 w-11 rounded-xl p-1.5", px: 36, text: "text-2xl" },
};

export function CivicLogo({
  size = "md",
  showText = true,
  subtitle,
  className = "",
}: CivicLogoProps) {
  const cfg = SIZE_MAP[size];

  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-[#F5F8FF] to-[#E3EEFF] ring-1 ring-[#63D8E8]/35 shadow-[0_4px_14px_rgba(23,105,255,0.2)] ${cfg.box}`}
      >
        <Image
          src="/images/civicque-logo-sm.png"
          alt="CivicQue logo"
          width={cfg.px}
          height={cfg.px}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      {showText && (
        <span className="min-w-0">
          <span
            className={`block truncate font-bold tracking-tight text-[#F5F8FF] ${cfg.text}`}
          >
            Civic<span className="text-[#63D8E8]">Que</span>
          </span>
          {subtitle && (
            <span className="block truncate text-xs text-[#A5B4C8]">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
