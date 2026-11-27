"use client";

import React from "react";
import { RefreshCw } from "lucide-react";

export function SonarRebookButton({
  label = "1-Tap Rebook",
  onClick,
  disabled = false,
}: {
  label?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative flex w-full items-center justify-center overflow-visible py-1.5">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[16px] border-[1.5px] border-[#E63E32] animate-sonar-ring"
        style={{ animationDelay: "0ms" }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[16px] border-[1.5px] border-[#E63E32] animate-sonar-ring"
        style={{ animationDelay: "700ms" }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[16px] border border-[#E63E32] animate-sonar-ring"
        style={{ animationDelay: "1400ms" }}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="relative z-10 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[14px] font-bold text-white shadow-cta transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        <RefreshCw size={15} strokeWidth={1.75} className="shrink-0" />
        <span>{label}</span>
      </button>
    </div>
  );
}
