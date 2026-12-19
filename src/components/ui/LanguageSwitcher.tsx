"use client";

import React from "react";
import { Globe } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { LanguageCode, SUPPORTED_LANGUAGES } from "@/lib/i18n";

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <Globe className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
      <select
        aria-label={t.nav.language}
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        className="h-9 min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 focus:border-[#166534] focus:outline-none focus:ring-2 focus:ring-[#166534]/20"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeName} ({lang.name})
          </option>
        ))}
      </select>
    </div>
  );
}
