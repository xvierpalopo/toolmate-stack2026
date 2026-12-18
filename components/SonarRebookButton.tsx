"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export function SonarRebookButton({
  label,
  onClick,
  disabled = false,
}: {
  label?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  const { tr } = useLanguage();
  const resolvedLabel = label ?? tr("1-Tap Rebook", "Pindah Teknisi 1-Tap");
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-60"
    >
      <RefreshCw size={15} strokeWidth={1.75} className="shrink-0" />
      <span>{resolvedLabel}</span>
    </button>
  );
}
