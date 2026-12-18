"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clock,
  FileCheck2,
  MessageSquare,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { useLanguage } from "@/components/LanguageProvider";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  TECH_TOUR_DONE_KEY,
  clearTechTourDemoSuppress,
  isTechTourDemoSuppressed,
  setStorageFlag,
  useStorageFlag,
} from "@/components/onboardingStorage";

interface TechTourStep {
  title: string;
  body: string;
  badge: string;
  titleId: string;
  bodyId: string;
  badgeId: string;
  icon: typeof Clock;
}

const TECH_TOUR_STEPS: readonly TechTourStep[] = [
  {
    badge: "Step 1 · 15-Min Reply",
    title: "Accept jobs within 15 minutes to unlock address",
    body: "Confirm incoming nearby requests within 15 minutes to lock your 2-hour slot with a 30-minute travel buffer and reveal the homeowner's street address.",
    badgeId: "Langkah 1 · Balas 15 Menit",
    titleId: "Terima tugas dalam 15 menit untuk membuka alamat",
    bodyId: "Terima permintaan di sekitar Anda dalam 15 menit untuk mengunci jadwal 2 jam (sudah termasuk jeda perjalanan 30 mnt) dan membuka alamat lengkap pemilik rumah.",
    icon: Clock,
  },
  {
    badge: "Step 2 · Safety & Quotes",
    title: "Share safety tips and itemized quotes",
    body: "Send quick pre-arrival safety notes, then submit a clear parts and labor quote that automatically credits the Rp 35,000 inspection fee.",
    badgeId: "Langkah 2 · Keamanan & Penawaran",
    titleId: "Kirim tips keamanan dan penawaran rinci",
    bodyId: "Kirim catatan keamanan singkat sebelum tiba, lalu kirim penawaran suku cadang dan jasa yang otomatis dipotong biaya survei Rp 35.000.",
    icon: MessageSquare,
  },
  {
    badge: "Step 3 · Fair Payout",
    title: "Upload completion proof or handover report",
    body: "Upload a finished repair photo to release full payout, or submit a Verified Handover Report if a quote is declined so your Rp 35,000 visit fee is protected.",
    badgeId: "Langkah 3 · Bayaran Adil",
    titleId: "Unggah bukti selesai atau laporan pemeriksaan",
    bodyId: "Unggah foto hasil perbaikan agar dana cair penuh, atau kirim laporan pemeriksaan bila penawaran ditolak supaya biaya kunjungan Rp 35.000 tetap aman.",
    icon: FileCheck2,
  },
];

interface TechGuidedTourModalProps {
  forceOpen?: boolean;
  onManualClose?: () => void;
}

export function TechGuidedTourModal({
  forceOpen = false,
  onManualClose,
}: TechGuidedTourModalProps) {
  const pathname = usePathname();
  const { activeRole } = useDemoApp();
  const { tr, locale } = useLanguage();
  const isId = locale === "id";
  const techTourDone = useStorageFlag(TECH_TOUR_DONE_KEY);
  const [stepIdx, setStepIdx] = useState(0);
  const [dismissedThisSession, setDismissedThisSession] = useState(false);
  const openedRef = useRef<{ pathname: string; role: string } | null>(null);

  const demoSuppressed = isTechTourDemoSuppressed();
  const autoOpen =
    pathname === "/tech/jobs" &&
    activeRole === "technician" &&
    !techTourDone &&
    !demoSuppressed &&
    !dismissedThisSession;

  const open = forceOpen || autoOpen;

  useEffect(() => {
    if (!open) {
      openedRef.current = null;
      return;
    }
    if (!openedRef.current) {
      openedRef.current = { pathname, role: activeRole };
      return;
    }
    if (
      openedRef.current.pathname !== pathname ||
      openedRef.current.role !== activeRole
    ) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (cancelled) return;
        setDismissedThisSession(true);
        onManualClose?.();
      });
      return () => {
        cancelled = true;
      };
    }
  }, [open, pathname, activeRole, onManualClose]);

  function handleClose() {
    clearTechTourDemoSuppress();
    setStorageFlag(TECH_TOUR_DONE_KEY, true);
    setDismissedThisSession(true);
    setStepIdx(0);
    onManualClose?.();
  }

  const currentStep = TECH_TOUR_STEPS[stepIdx] || TECH_TOUR_STEPS[0];
  const StepIcon = currentStep.icon;
  const isLast = stepIdx === TECH_TOUR_STEPS.length - 1;

  return (
    <FloatingBottomSheet
      nativeI18n
      open={open}
      onClose={handleClose}
      title={tr("Technician Quick Tour", "Tur Singkat Teknisi")}
      subtitle={tr(
        "3 steps to accept jobs and get paid safely",
        "3 langkah menerima tugas dan dibayar dengan aman"
      )}
      statusBadge={isId ? currentStep.badgeId : currentStep.badge}
      ariaLabel={tr("Technician 3-step guided tour", "Tur 3 langkah untuk teknisi")}
      zIndexClass="z-[76]"
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-[13px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            {tr("Skip", "Lewati")}
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-[13px] font-bold text-[var(--text-primary)]"
              >
                {tr("Back", "Kembali")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  handleClose();
                } else {
                  setStepIdx((s) => s + 1);
                }
              }}
              className="tm-tactile inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
            >
              <span>
                {isLast
                  ? tr("Start Taking Jobs", "Mulai Terima Tugas")
                  : tr("Next", "Lanjut")}
              </span>
              {isLast ? (
                <Check size={15} strokeWidth={2.2} />
              ) : (
                <ArrowRight size={15} strokeWidth={2.2} />
              )}
            </button>
          </div>
        </div>
      }
    >
      <div
        className="space-y-4 text-left"
        data-testid="tech-guided-tour-modal"
        data-i18n-native="true"
      >
        <div className="flex items-center gap-1.5">
          {TECH_TOUR_STEPS.map((s, idx) => (
            <span
              key={s.badge}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                idx === stepIdx
                  ? "w-6 bg-[var(--accent-primary)]"
                  : "w-2 bg-[var(--border-strong)]"
              }`}
            />
          ))}
          <span className="ml-1 text-[11px] font-bold text-[var(--text-secondary)]">
            {tr(
              `${stepIdx + 1} of ${TECH_TOUR_STEPS.length}`,
              `${stepIdx + 1} dari ${TECH_TOUR_STEPS.length}`
            )}
          </span>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
            <StepIcon size={21} strokeWidth={1.85} />
          </div>
          <h3 className="mt-3 font-display text-[16.5px] font-extrabold leading-snug text-[var(--text-primary)]">
            {isId ? currentStep.titleId : currentStep.title}
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {isId ? currentStep.bodyId : currentStep.body}
          </p>
        </div>
      </div>
    </FloatingBottomSheet>
  );
}
