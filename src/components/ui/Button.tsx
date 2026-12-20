import React from "react";
import { Loader2 } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#1769FF] to-[#13B8A6] text-[#F5F8FF] hover:from-[#3D8BFF] hover:to-[#16A67A] focus-visible:ring-[#3D8BFF] shadow-[0_6px_20px_-4px_rgba(23,105,255,0.45)]",
  secondary:
    "bg-gradient-to-r from-[#13B8A6] to-[#16A67A] text-[#071426] font-semibold hover:brightness-110 focus-visible:ring-[#13B8A6] shadow-sm",
  outline:
    "border border-[#263C56] bg-[#10243D]/80 text-[#F5F8FF] hover:border-[#3D8BFF]/60 hover:bg-[#152C48] focus-visible:ring-[#3D8BFF]",
  ghost:
    "text-[#A5B4C8] hover:bg-[#152C48] hover:text-[#F5F8FF] focus-visible:ring-[#3D8BFF]",
  danger:
    "bg-red-600/90 text-[#F5F8FF] hover:bg-red-500 focus-visible:ring-red-400 shadow-sm",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-6 text-base rounded-xl gap-2.5",
};

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  leftIcon,
  rightIcon,
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#071426] disabled:pointer-events-none disabled:opacity-50 cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon
      )}
      {children}
      {!isLoading && rightIcon}
    </button>
  );
}
