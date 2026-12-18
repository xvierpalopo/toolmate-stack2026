"use client";

import React from "react";
import { Check } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface HomeownerStepIndicatorProps {
  currentStep: 1 | 2 | 3 | 4;
  className?: string;
}

const STEPS = [
  { step: 1 as const, en: "1. Photo", id: "1. Foto" },
  { step: 2 as const, en: "2. Check", id: "2. Hasil Cek" },
  { step: 3 as const, en: "3. Tech", id: "3. Pilih Teknisi" },
  { step: 4 as const, en: "4. Pay", id: "4. Bayar" },
];

export function HomeownerStepIndicator({
  currentStep,
  className = "",
}: HomeownerStepIndicatorProps) {
  const { tr } = useLanguage();

  return (
    <nav
      aria-label={tr("Booking steps", "Langkah pemesanan")}
      data-testid="homeowner-step-indicator"
      data-i18n-native="true"
      className={`flex w-full items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 ${className}`}
    >
      {STEPS.map((item) => {
        const isDone = item.step < currentStep;
        const isCurrent = item.step === currentStep;
        return (
          <div
            key={item.step}
            aria-current={isCurrent ? "step" : undefined}
            className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-center text-[10.5px] font-bold leading-tight transition-colors ${
              isCurrent
                ? "bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                : isDone
                  ? "text-[var(--success-fg)]"
                  : "text-[var(--text-secondary)]"
            }`}
          >
            {isDone && (
              <Check size={11} strokeWidth={2.4} className="shrink-0" />
            )}
            <span className="truncate">{tr(item.en, item.id)}</span>
          </div>
        );
      })}
    </nav>
  );
}
