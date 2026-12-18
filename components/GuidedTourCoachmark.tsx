"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ONBOARDING_DONE_KEY,
  TOUR_DONE_KEY,
  setStorageFlag,
  useStorageFlag,
} from "@/components/onboardingStorage";

interface TourStep {
  target: string;
  titleEn: string;
  titleId: string;
  bodyEn: string;
  bodyId: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    target: "scan-cta",
    titleEn: "Start with a quick photo",
    titleId: "Mulai dengan foto cepat",
    bodyEn:
      "Snap a photo of the leaking pipe, AC, or breaker. Handy screens for hazards and gives a local price range.",
    bodyId:
      "Foto pipa bocor, AC, atau panel listrik. Handy mengecek potensi bahaya dan memberi kisaran biaya lokal.",
  },
  {
    target: "verified-pros",
    titleEn: "Pick a verified local pro",
    titleId: "Pilih teknisi lokal terverifikasi",
    bodyEn:
      "Browse multi-tier verified AC, plumbing, and electrical pros near you with live 2-hour arrival schedules.",
    bodyId:
      "Lihat teknisi AC, saluran & pipa, serta kelistrikan terdekat yang terverifikasi lengkap dengan jadwal kedatangan.",
  },
  {
    target: "handy-fab",
    titleEn: "Ask Handy anytime",
    titleId: "Tanya Handy kapan saja",
    bodyEn:
      "Have an app question or need a safe external check before scanning? Tap Handy anytime.",
    bodyId:
      "Ada pertanyaan soal aplikasi atau perlu cek awal sebelum foto? Ketuk Handy kapan saja.",
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Guided Tour Coachmark with a true SVG mask spotlight cutout so the
 * highlighted element stays 100% bright, crisp, and undimmed.
 */
export function GuidedTourCoachmark() {
  const pathname = usePathname();
  const { tr } = useLanguage();
  const onboardingDone = useStorageFlag(ONBOARDING_DONE_KEY);
  const tourDone = useStorageFlag(TOUR_DONE_KEY);

  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [exiting, setExiting] = useState(false);

  const active = pathname === "/home" && onboardingDone && !tourDone;
  const currentStep = TOUR_STEPS[stepIdx] || TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    if (typeof document === "undefined") return;
    const el = document.querySelector<HTMLElement>(
      `[data-tour="${currentStep.target}"]`
    );
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: Math.round(r.top),
      left: Math.round(r.left),
      width: Math.round(r.width),
      height: Math.round(r.height),
    });
  }, [currentStep.target]);

  useEffect(() => {
    if (!active) return;

    const el = document.querySelector<HTMLElement>(
      `[data-tour="${currentStep.target}"]`
    );
    if (el && currentStep.target !== "handy-fab") {
      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      el.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "center",
      });
    }

    const rafId = window.requestAnimationFrame(measureTarget);
    const timer1 = window.setTimeout(measureTarget, 120);
    const timer2 = window.setTimeout(measureTarget, 320);

    const onUpdate = () => window.requestAnimationFrame(measureTarget);
    window.addEventListener("resize", onUpdate);
    window.addEventListener("scroll", onUpdate, { passive: true });
    window.visualViewport?.addEventListener("resize", onUpdate);
    window.visualViewport?.addEventListener("scroll", onUpdate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.removeEventListener("resize", onUpdate);
      window.removeEventListener("scroll", onUpdate);
      window.visualViewport?.removeEventListener("resize", onUpdate);
      window.visualViewport?.removeEventListener("scroll", onUpdate);
    };
  }, [active, currentStep.target, measureTarget]);

  const closeTour = useCallback(() => {
    if (exiting) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setStorageFlag(TOUR_DONE_KEY, true);
      setStepIdx(0);
      return;
    }
    setExiting(true);
    window.setTimeout(() => {
      setStorageFlag(TOUR_DONE_KEY, true);
      setExiting(false);
      setStepIdx(0);
    }, 340);
  }, [exiting]);

  useEffect(() => {
    if (!active) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeTour();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [active, closeTour]);

  if (!active) return null;

  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const pad = currentStep.target === "handy-fab" ? 5 : 6;
  const hasRect = Boolean(rect && rect.width > 0 && rect.height > 0);
  const cutLeft = hasRect && rect ? rect.left - pad : 0;
  const cutTop = hasRect && rect ? rect.top - pad : 0;
  const cutWidth = hasRect && rect ? rect.width + pad * 2 : 0;
  const cutHeight = hasRect && rect ? rect.height + pad * 2 : 0;

  const placeCardAbove =
    hasRect && rect ? rect.top > window.innerHeight * 0.52 : false;

  const cardStyle: React.CSSProperties =
    hasRect && rect
      ? placeCardAbove
        ? {
            bottom: Math.max(
              24,
              window.innerHeight - rect.top + pad + 14
            ),
          }
        : {
            top: Math.min(
              window.innerHeight - 210,
              rect.top + rect.height + pad + 14
            ),
          }
      : { bottom: 108 };

  return (
    <div
      data-i18n-native="true"
      role="dialog"
      aria-modal="true"
      aria-label={tr("Home guided tour", "Panduan beranda")}
      className={`fixed inset-0 z-[75] transition-opacity duration-300 ${
        exiting ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* True Spotlight Cutout Backdrop via SVG Mask */}
      <svg
        aria-hidden="true"
        onClick={closeTour}
        className="fixed inset-0 z-[75] h-full w-full cursor-default"
      >
        <defs>
          <mask id="tm-tour-spotlight-mask">
            <rect width="100%" height="100%" fill="white" />
            {hasRect && (
              <rect
                x={cutLeft}
                y={cutTop}
                width={cutWidth}
                height={cutHeight}
                rx="16"
                ry="16"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(48, 36, 33, 0.58)"
          mask="url(#tm-tour-spotlight-mask)"
        />
      </svg>

      {/* Crisp Undimmed Spotlight Border Sweep + Persistent Pulse */}
      {hasRect && (
        <div
          key={currentStep.target}
          aria-hidden="true"
          data-testid="tour-spotlight-ring"
          style={{
            top: cutTop,
            left: cutLeft,
            width: cutWidth,
            height: cutHeight,
          }}
          className="tm-spotlight-pulse pointer-events-none fixed z-[76] rounded-2xl"
        >
          <svg
            key={currentStep.target}
            width="100%"
            height="100%"
            className="absolute inset-0 overflow-visible"
          >
            <rect
              x="1"
              y="1"
              width={Math.max(2, cutWidth - 2)}
              height={Math.max(2, cutHeight - 2)}
              rx="16"
              ry="16"
              fill="none"
              stroke="#E63E32"
              strokeWidth="2.5"
              strokeDasharray="1200"
              className="tm-border-sweep"
            />
          </svg>
        </div>
      )}

      {/* Positioned Tooltip Card clamped inside max-w-[430px] */}
      <div
        style={cardStyle}
        className="fixed left-1/2 z-[78] w-[calc(100%-2rem)] max-w-[398px] -translate-x-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <span
                key={s.target}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === stepIdx ? "w-5 bg-[var(--accent-primary)]" : "w-1.5 bg-[#E6E1DE]"
                }`}
              />
            ))}
            <span className="ml-1 text-[11px] font-bold text-[var(--text-secondary)]">
              {stepIdx + 1} of {TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={closeTour}
            className="rounded-lg px-2 py-1 text-[11.5px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            {tr("Skip Tour", "Lewati Panduan")}
          </button>
        </div>

        <div key={currentStep.target} className="tm-tour-text-in mt-2.5">
          <h3 className="font-display text-[16px] font-extrabold text-[var(--text-primary)]">
            {tr(currentStep.titleEn, currentStep.titleId)}
          </h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {tr(currentStep.bodyEn, currentStep.bodyId)}
          </p>
        </div>

        <div className="mt-3.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                closeTour();
              } else {
                setStepIdx((prev) => prev + 1);
              }
            }}
            className="tm-tactile inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span>{isLast ? tr("Done", "Selesai") : tr("Next", "Lanjut")}</span>
            {isLast ? (
              <Check size={15} strokeWidth={2.2} />
            ) : (
              <ArrowRight size={15} strokeWidth={2.2} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
