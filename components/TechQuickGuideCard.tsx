"use client";

import React from "react";
import { X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  TECH_GUIDE_DISMISSED_KEY,
  setStorageFlag,
  useStorageFlag,
} from "@/components/onboardingStorage";

const STEPS = [
  {
    en: "Go Online, then read the problem summary and any safety warning before you accept.",
    id: "Nyalakan status Online, lalu baca ringkasan masalah dan peringatan bahaya sebelum menerima pesanan.",
  },
  {
    en: "Check the location and send an itemized quote in the app. Start the repair only after the homeowner approves it.",
    id: "Cek lokasi dan kirim penawaran rinci lewat aplikasi. Mulai perbaikan setelah pemilik rumah setuju.",
  },
  {
    en: "Upload a photo of the finished work. The protected Rp 35,000 and repair fee are then paid to your bank account.",
    id: "Unggah foto hasil kerja. Dana Rp 35.000 dan biaya perbaikan yang terlindungi lalu cair ke rekening Anda.",
  },
] as const;

export const TECH_GUIDE_CARD_ID = "tech-quick-guide";

export function openTechQuickGuide(): void {
  setStorageFlag(TECH_GUIDE_DISMISSED_KEY, false);
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    document
      .getElementById(TECH_GUIDE_CARD_ID)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

export function TechQuickGuideCard({ className = "" }: { className?: string }) {
  const { tr } = useLanguage();
  const dismissed = useStorageFlag(TECH_GUIDE_DISMISSED_KEY);

  if (dismissed) return null;

  return (
    <section
      id={TECH_GUIDE_CARD_ID}
      data-testid="tech-quick-guide"
      aria-label={tr("How jobs work", "Cara kerja pesanan")}
      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
          {tr("How jobs work", "Cara kerja pesanan")}
        </h2>
        <button
          type="button"
          data-testid="tech-quick-guide-close"
          onClick={() => setStorageFlag(TECH_GUIDE_DISMISSED_KEY, true)}
          aria-label={tr("Close guide", "Tutup panduan")}
          className="-m-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>
      <ol className="mt-2 space-y-1.5">
        {STEPS.map((step, i) => (
          <li key={step.en} className="flex gap-2.5 text-[12px] leading-snug text-[var(--text-secondary)]">
            <span className="mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[10.5px] font-bold text-white">
              {i + 1}
            </span>
            <span>{tr(step.en, step.id)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
