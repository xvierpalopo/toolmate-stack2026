"use client";

import React, { useEffect, useState } from "react";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { useLanguage } from "@/components/LanguageProvider";

const DEFAULT_MESSAGES = {
  en: [
    "Checking photo for electrical and water hazards…",
    "Matching service category and required tools…",
    "Estimating fair local repair price range…",
  ],
  id: [
    "Mengecek foto untuk potensi bahaya listrik dan air…",
    "Mencocokkan kategori layanan dan peralatan yang dibutuhkan…",
    "Memperkirakan kisaran harga perbaikan wajar…",
  ],
};

export function TriageLoadingCard({
  variant = "full",
  title,
  messages,
  className = "",
}: {
  variant?: "full" | "compact";
  title?: string;
  messages?: string[];
  className?: string;
}) {
  const { locale, tr } = useLanguage();
  const resolvedTitle =
    title ?? tr("Handy is reviewing your issue", "Handy sedang memeriksa masalah Anda");
  const resolvedMessages =
    messages ?? (locale === "id" ? DEFAULT_MESSAGES.id : DEFAULT_MESSAGES.en);
  const [msgIdx, setMsgIdx] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (variant !== "full" || resolvedMessages.length <= 1) return;
    let swapTimer: number | null = null;
    const interval = window.setInterval(() => {
      setFading(true);
      swapTimer = window.setTimeout(() => {
        setMsgIdx((prev) => (prev + 1) % resolvedMessages.length);
        setFading(false);
      }, 200);
    }, 2600);

    return () => {
      window.clearInterval(interval);
      if (swapTimer !== null) window.clearTimeout(swapTimer);
    };
  }, [variant, resolvedMessages.length]);

  if (variant === "compact") {
    return (
      <div className={className}>
        <ToolParadeLoader size="sm" label={resolvedTitle} />
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-6 text-center ${className}`}
    >
      <ToolParadeLoader size="md" label={resolvedTitle} />

      <div className="mt-1.5 flex min-h-[40px] items-center justify-center">
        <p
          className={`text-[12.5px] leading-snug text-[var(--text-secondary)] transition-opacity duration-150 ${
            fading ? "opacity-0" : "opacity-100"
          }`}
        >
          {resolvedMessages[msgIdx % resolvedMessages.length]}
        </p>
      </div>
    </div>
  );
}
