import React from "react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Input({
  label,
  error,
  helperText,
  id,
  className = "",
  ...props
}: InputProps) {
  const inputId = id || props.name;
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-[#F5F8FF]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`flex h-11 w-full rounded-xl border bg-[#0B1F36] px-3.5 py-2 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 transition-colors focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/50 focus:border-[#3D8BFF] disabled:cursor-not-allowed disabled:opacity-50 ${
          error ? "border-red-500 focus:ring-red-500" : "border-[#263C56]"
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!error && helperText && (
        <p className="text-xs text-[#A5B4C8]">{helperText}</p>
      )}
    </div>
  );
}

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({
  label,
  error,
  id,
  className = "",
  ...props
}: TextareaProps) {
  const textareaId = id || props.name;
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-sm font-medium text-[#F5F8FF]"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        className={`flex min-h-[96px] w-full rounded-xl border bg-[#0B1F36] px-3.5 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 transition-colors focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/50 focus:border-[#3D8BFF] disabled:cursor-not-allowed disabled:opacity-50 ${
          error ? "border-red-500 focus:ring-red-500" : "border-[#263C56]"
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
