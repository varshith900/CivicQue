import React from "react";

type BadgeVariant =
  | "default"
  | "primary"
  | "secondary"
  | "purple"
  | "cyan"
  | "emerald"
  | "warning"
  | "danger"
  | "info";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeVariants: Record<BadgeVariant, string> = {
  default: "bg-[#152C48] text-[#A5B4C8] border-[#263C56]",
  primary: "bg-[#1769FF]/20 text-[#63D8E8] border-[#3D8BFF]/40",
  secondary: "bg-[#13B8A6]/15 text-[#63D8E8] border-[#13B8A6]/40",
  purple: "bg-purple-500/15 text-purple-300 border-purple-400/35",
  cyan: "bg-[#63D8E8]/15 text-[#63D8E8] border-[#63D8E8]/40",
  emerald: "bg-[#16A67A]/20 text-[#34D399] border-[#16A67A]/40",
  warning: "bg-[#E6B65C]/15 text-[#E6B65C] border-[#E6B65C]/40",
  danger: "bg-red-500/15 text-red-300 border-red-400/40",
  info: "bg-[#3D8BFF]/15 text-[#93C5FD] border-[#3D8BFF]/40",
};

export function Badge({
  variant = "default",
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeVariants[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
