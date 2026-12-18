"use client";

import React from "react";
import { useLanguage } from "@/components/LanguageProvider";

interface LanguageTogglePillProps {
  variant?: "dark" | "light";
  className?: string;
}

export function LanguageTogglePill({
  variant = "dark",
  className = "",
}: LanguageTogglePillProps) {
  const { locale, setLocale, tr } = useLanguage();

  const containerCls =
    variant === "dark"
      ? "border-white/15 bg-white/10"
      : "border-[var(--border-subtle)] bg-[var(--bg-card)]";

  const activeCls = "bg-[var(--accent-primary)] text-white";
  const inactiveCls =
    variant === "dark"
      ? "text-white/80 hover:text-white"
      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]";

  return (
    <div
      role="group"
      aria-label={tr("Language switcher", "Pilihan bahasa")}
      data-testid="language-toggle-pill"
      className={`inline-flex h-8 items-center rounded-lg border p-0.5 text-[11px] font-extrabold ${containerCls} ${className}`}
    >
      <button
        type="button"
        aria-pressed={locale === "en"}
        onClick={() => setLocale("en")}
        className={`flex h-full items-center justify-center rounded-md px-2 transition-colors ${
          locale === "en" ? activeCls : inactiveCls
        }`}
      >
        EN
      </button>
      <button
        type="button"
        aria-pressed={locale === "id"}
        onClick={() => setLocale("id")}
        className={`flex h-full items-center justify-center rounded-md px-2 transition-colors ${
          locale === "id" ? activeCls : inactiveCls
        }`}
      >
        ID
      </button>
    </div>
  );
}
