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
  icon: typeof Clock;
}

const TECH_TOUR_STEPS: readonly TechTourStep[] = [
  {
    badge: "Step 1 · 15m SLA",
    title: "Accept jobs within 15m SLA & unlock address",
    body: "Confirm incoming Depok requests within 15 minutes to lock your 2-hour slot with a 30-minute travel buffer and unlock the homeowner's full street address.",
    icon: Clock,
  },
  {
    badge: "Step 2 · Safety & Quotes",
    title: "Send pre-arrival safety tips & itemized quotes",
    body: "Use 1-tap safety chips before arrival so the area is safe, then send a clear Parts & Labor quote that automatically credits the Rp 35,000 inspection fee.",
    icon: MessageSquare,
  },
  {
    badge: "Step 3 · Fair Payout",
    title: "Upload completion proof or handover report",
    body: "Attach a finished repair photo to release full payout, or submit a structured handover report if a quote is declined so your Rp 35,000 fee releases fairly.",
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
      open={open}
      onClose={handleClose}
      title="Technician Quick Tour"
      subtitle="3 steps to accept jobs and get paid safely"
      statusBadge={currentStep.badge}
      ariaLabel="Technician 3-step guided tour"
      zIndexClass="z-[76]"
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-[13px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-[13px] font-bold text-[var(--text-primary)]"
              >
                Back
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
              <span>{isLast ? "Start Taking Jobs" : "Next"}</span>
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
      <div className="space-y-4 text-left" data-testid="tech-guided-tour-modal">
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
            {stepIdx + 1} of {TECH_TOUR_STEPS.length}
          </span>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
            <StepIcon size={21} strokeWidth={1.85} />
          </div>
          <h3 className="mt-3 font-display text-[16.5px] font-extrabold leading-snug text-[var(--text-primary)]">
            {currentStep.title}
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {currentStep.body}
          </p>
        </div>
      </div>
    </FloatingBottomSheet>
  );
}
