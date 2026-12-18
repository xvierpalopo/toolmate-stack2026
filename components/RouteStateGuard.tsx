"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface RouteStateGuardProps {
  currentLabel: string;
  targetHref: string;
  targetCta?: string;
  description?: string;
  autoRedirectMs?: number;
}

export function RouteStateGuard({
  currentLabel,
  targetHref,
  targetCta,
  description,
  autoRedirectMs,
}: RouteStateGuardProps) {
  const router = useRouter();
  const { tr } = useLanguage();
  const resolvedCta = targetCta ?? tr("Open Current Step", "Buka Langkah Saat Ini");
  const resolvedDescription =
    description ??
    tr(
      "This booking has moved to a different step. We synced the latest status so you don't repeat an outdated action.",
      "Pesanan ini sudah pindah ke langkah lain. Status terbaru sudah kami sinkronkan agar Anda tidak mengulang langkah lama."
    );

  useEffect(() => {
    if (!autoRedirectMs || autoRedirectMs <= 0) return;
    const timer = window.setTimeout(() => {
      router.replace(targetHref);
    }, autoRedirectMs);
    return () => window.clearTimeout(timer);
  }, [autoRedirectMs, router, targetHref]);

  return (
    <section
      className="mx-auto my-6 max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-sm"
      role="status"
      aria-live="polite"
    >
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
          <RefreshCw className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-subtle)]">
            {tr("Status synced", "Status diperbarui")}
          </p>
          <h2 className="truncate font-display text-base font-bold text-[var(--text-primary)]">
            {currentLabel}
          </h2>
        </div>
      </div>

      <p className="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
        {resolvedDescription}
      </p>

      <button
        type="button"
        onClick={() => router.replace(targetHref)}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
      >
        <span>{resolvedCta}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </section>
  );
}
