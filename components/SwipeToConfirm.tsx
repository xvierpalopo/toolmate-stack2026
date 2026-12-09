"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";

interface SwipeToConfirmProps {
  label: string;
  submittingLabel?: string;
  fallbackButtonLabel?: string;
  disabled?: boolean;
  submitting?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * CRED Swipe-to-Pay interaction adapted to ToolMate Flat V3.
 * 60fps Pointer Events drag with elastic snap-back (<90%), floating top status pill,
 * and an accessible direct tap fallback for keyboard / reduced-motion users.
 */
export function SwipeToConfirm({
  label,
  submittingLabel = "Confirming payment...",
  fallbackButtonLabel = "Or tap here to confirm",
  disabled = false,
  submitting = false,
  onConfirm,
}: SwipeToConfirmProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(0);
  const progressRef = useRef(0);

  const [locked, setLocked] = useState(false);

  const KNOB_SIZE = 44;
  const PADDING = 4;

  function applyVisual(px: number, pct: number, animate: boolean) {
    const knob = knobRef.current;
    const fill = fillRef.current;
    const text = labelRef.current;
    if (knob) {
      knob.style.transition = animate
        ? "transform 280ms cubic-bezier(0.22, 1.25, 0.36, 1)"
        : "none";
      knob.style.transform = `translate3d(${px}px, 0, 0)`;
    }
    if (fill) {
      fill.style.transition = animate
        ? "transform 280ms cubic-bezier(0.22, 1.25, 0.36, 1)"
        : "none";
      fill.style.transform = `scaleX(${Math.max(0.001, pct)})`;
    }
    if (text) {
      text.style.opacity = String(Math.max(0.15, 1 - pct * 0.85));
    }
  }

  useEffect(() => {
    if (!submitting && locked) {
      const timer = window.setTimeout(() => {
        setLocked(false);
        progressRef.current = 0;
        applyVisual(0, 0, true);
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, [submitting, locked]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (disabled || submitting || locked) return;
    const track = trackRef.current;
    if (!track) return;

    draggingRef.current = true;
    startXRef.current = e.clientX;
    maxTravelRef.current = Math.max(
      1,
      track.clientWidth - KNOB_SIZE - PADDING * 2
    );
    progressRef.current = 0;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture may fail in synthetic events
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    const delta = e.clientX - startXRef.current;
    const clamped = Math.max(0, Math.min(maxTravelRef.current, delta));
    const pct = clamped / maxTravelRef.current;
    progressRef.current = pct;
    applyVisual(clamped, pct, false);
  }

  function finishDrag() {
    if (!draggingRef.current) return;
    draggingRef.current = false;

    if (progressRef.current >= 0.9) {
      setLocked(true);
      applyVisual(maxTravelRef.current, 1, true);
      void onConfirm();
    } else {
      progressRef.current = 0;
      applyVisual(0, 0, true);
    }
  }

  function handleKeyboardOrTap() {
    if (disabled || submitting || locked) return;
    setLocked(true);
    const track = trackRef.current;
    const maxTravel = track
      ? Math.max(1, track.clientWidth - KNOB_SIZE - PADDING * 2)
      : 220;
    applyVisual(maxTravel, 1, true);
    void onConfirm();
  }

  return (
    <div className="w-full space-y-2">
      {/* Swipe Track */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled || submitting ? -1 : 0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={locked || submitting ? 100 : 0}
        aria-disabled={disabled || submitting}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleKeyboardOrTap();
          }
        }}
        className={`relative flex h-[52px] w-full select-none items-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 touch-none focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
          disabled ? "opacity-55" : ""
        }`}
      >
        {/* Progressive #E63E32 Fill */}
        <div
          ref={fillRef}
          aria-hidden="true"
          style={{ transform: "scaleX(0.001)", transformOrigin: "left" }}
          className="pointer-events-none absolute inset-y-0 left-0 w-full rounded-2xl bg-[var(--accent-primary)]/15"
        />

        {/* Center Instruction Copy */}
        <span
          ref={labelRef}
          className="pointer-events-none relative z-[1] w-full pl-11 pr-3 text-center font-display text-[13.5px] font-bold text-[var(--text-primary)]"
        >
          {submitting ? submittingLabel : label}
        </span>

        {/* Draggable Knob */}
        <div
          ref={knobRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="absolute top-1 left-1 z-[2] flex h-[44px] w-[44px] cursor-grab items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white active:cursor-grabbing"
        >
          {submitting || locked ? (
            <Check size={18} strokeWidth={2.5} />
          ) : (
            <ArrowRight size={18} strokeWidth={2.4} />
          )}
        </div>
      </div>

      {/* Accessible Direct Tap Fallback */}
      <button
        type="button"
        disabled={disabled || submitting}
        onClick={handleKeyboardOrTap}
        className="w-full py-1 text-center text-[11.5px] font-semibold text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-50"
      >
        {fallbackButtonLabel}
      </button>
    </div>
  );
}

/**
 * CRED Confirmation Stage: soft tint bloom, horizontal coin flip,
 * SVG checkmark draw + expanding halo, and staggered receipt metadata.
 */
export function CredConfirmationView({
  title = "Payment Confirmed",
  amountLabel = "Rp 35,000",
  subtitle = "Held safely until repair is confirmed.",
  receiptMeta = [],
}: {
  title?: string;
  amountLabel?: string;
  subtitle?: string;
  receiptMeta?: { label: string; value: string }[];
}) {
  return (
    <div className="relative flex flex-col items-center py-4 text-center">
      {/* Soft Radial Tint Bloom */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span
          aria-hidden="true"
          className="tm-cred-bloom absolute inset-0 rounded-full bg-[var(--success-bg-strong)]"
        />
        <span
          aria-hidden="true"
          className="tm-cred-halo absolute inset-2 rounded-full border-2 border-[var(--success-border)]"
        />

        {/* Horizontal Coin Flip Badge + SVG Checkmark Draw */}
        <span className="tm-cred-flip relative z-[2] flex h-14 w-14 items-center justify-center rounded-full border-2 border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ transform: "rotateY(180deg)" }}
          >
            <path
              d="M7 14.5L11.8 19.2L21 9.5"
              stroke="#15803D"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="tm-cred-check"
            />
          </svg>
        </span>
      </div>

      <h3 className="tm-cred-meta mt-3 font-display text-[18px] font-extrabold text-[var(--text-primary)]">
        {title}
      </h3>
      <div
        style={{ "--i": 1 } as React.CSSProperties}
        className="tm-cred-meta mt-0.5 font-display text-[20px] font-extrabold text-[var(--success-fg)]"
      >
        {amountLabel}
      </div>
      <p
        style={{ "--i": 2 } as React.CSSProperties}
        className="tm-cred-meta mt-1 max-w-[280px] text-[12.5px] text-[var(--text-secondary)]"
      >
        {subtitle}
      </p>

      {receiptMeta.length > 0 && (
        <div className="mt-4 w-full space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left text-[12px]">
          {receiptMeta.map((row, idx) => (
            <div
              key={row.label}
              style={{ "--i": idx + 3 } as React.CSSProperties}
              className="tm-cred-meta flex items-center justify-between gap-2"
            >
              <span className="text-[var(--text-secondary)]">{row.label}</span>
              <span className="font-bold text-[var(--text-primary)]">{row.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
