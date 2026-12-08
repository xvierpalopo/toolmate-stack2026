"use client";

import React, { useRef, useState } from "react";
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
  submittingLabel = "Verifying escrow...",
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
      {/* Floating Top Status Pill (Standard PWA pill inside 430px frame) */}
      {submitting && (
        <div
          role="status"
          aria-live="polite"
          className="tm-cred-pill-in fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 z-[90] flex items-center gap-2 rounded-full border border-[#E6E1DE] bg-white px-4 py-2 text-[12px] font-bold text-[#302421]"
        >
          <span className="h-2 w-2 rounded-full bg-[#E63E32]" />
          <span>{submittingLabel}</span>
        </div>
      )}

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
        className={`relative flex h-[52px] w-full select-none items-center overflow-hidden rounded-2xl border border-[#E6E1DE] bg-[#F6F6F6] p-1 touch-none focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
          disabled ? "opacity-55" : ""
        }`}
      >
        {/* Progressive #E63E32 Fill */}
        <div
          ref={fillRef}
          aria-hidden="true"
          style={{ transform: "scaleX(0.001)", transformOrigin: "left" }}
          className="pointer-events-none absolute inset-y-0 left-0 w-full rounded-2xl bg-[#E63E32]/15"
        />

        {/* Center Instruction Copy */}
        <span
          ref={labelRef}
          className="pointer-events-none relative z-[1] w-full pl-11 pr-3 text-center font-display text-[13.5px] font-bold text-[#302421]"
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
          className="absolute top-1 left-1 z-[2] flex h-[44px] w-[44px] cursor-grab items-center justify-center rounded-xl bg-[#E63E32] text-white active:cursor-grabbing"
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
        className="w-full py-1 text-center text-[11.5px] font-semibold text-[#6B625E] underline-offset-2 hover:text-[#302421] hover:underline focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-50"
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
  subtitle = "Held safely in 2-stage escrow until repair is confirmed.",
  receiptMeta = [],
}: {
  title?: string;
  amountLabel?: string;
  subtitle?: string;
  receiptMeta?: { label: string; value: string }[];
}) {
  return (
    <div className="relative flex flex-col items-center py-4 text-center">
      {/* Floating Top Success Pill */}
      <div
        role="status"
        aria-live="polite"
        className="tm-cred-pill-in fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 z-[90] flex items-center gap-1.5 rounded-full border border-[#15803D] bg-[#F0FDF4] px-4 py-2 text-[12px] font-bold text-[#15803D]"
      >
        <Check size={14} strokeWidth={2.5} />
        <span>Escrow Confirmed</span>
      </div>

      {/* Soft Radial Tint Bloom */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span
          aria-hidden="true"
          className="tm-cred-bloom absolute inset-0 rounded-full bg-[#DCFCE7]"
        />
        <span
          aria-hidden="true"
          className="tm-cred-halo absolute inset-2 rounded-full border-2 border-[#15803D]"
        />

        {/* Horizontal Coin Flip Badge + SVG Checkmark Draw */}
        <span className="tm-cred-flip relative z-[2] flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#15803D] bg-[#F0FDF4] text-[#15803D]">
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

      <h3 className="tm-cred-meta mt-3 font-display text-[18px] font-extrabold text-[#302421]">
        {title}
      </h3>
      <div
        style={{ "--i": 1 } as React.CSSProperties}
        className="tm-cred-meta mt-0.5 font-display text-[20px] font-extrabold text-[#15803D]"
      >
        {amountLabel}
      </div>
      <p
        style={{ "--i": 2 } as React.CSSProperties}
        className="tm-cred-meta mt-1 max-w-[280px] text-[12.5px] text-[#6B625E]"
      >
        {subtitle}
      </p>

      {receiptMeta.length > 0 && (
        <div className="mt-4 w-full space-y-1.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-left text-[12px]">
          {receiptMeta.map((row, idx) => (
            <div
              key={row.label}
              style={{ "--i": idx + 3 } as React.CSSProperties}
              className="tm-cred-meta flex items-center justify-between gap-2"
            >
              <span className="text-[#6B625E]">{row.label}</span>
              <span className="font-bold text-[#302421]">{row.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
