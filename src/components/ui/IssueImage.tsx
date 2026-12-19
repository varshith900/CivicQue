"use client";

import React, { useState } from "react";
import { ImageOff } from "lucide-react";

interface IssueImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function IssueImage({
  src,
  alt,
  className = "h-48 w-full rounded-lg border border-slate-200 object-cover",
}: IssueImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-slate-100 text-slate-400 ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="h-5 w-5" />
        <span className="text-[11px] font-medium">Image unavailable</span>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-lg">
      {!loaded && (
        <div
          className={`animate-pulse bg-slate-200 ${className}`}
          aria-hidden="true"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(true);
          setFailed(true);
        }}
        className={`${className} ${loaded ? "opacity-100" : "absolute inset-0 opacity-0"} transition-opacity duration-200`}
      />
    </div>
  );
}
