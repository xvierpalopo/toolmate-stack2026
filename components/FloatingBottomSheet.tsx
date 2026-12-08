"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface FloatingBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  statusBadge?: string;
  ariaLabel?: string;
  disableClose?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Plasma Duo floating bottom sheet adapted to ToolMate Flat V3.
 * Solid semi-transparent scrim (no blur), rounded-[28px] floating card,
 * spring rise, staggered slots, and crisp exit animation.
 */
export function FloatingBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  statusBadge,
  ariaLabel,
  disableClose = false,
  footer,
  children,
}: FloatingBottomSheetProps) {
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (disableClose || closing) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      onClose();
      return;
    }
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setClosing(false);
      onClose();
    }, 250);
  }, [closing, disableClose, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        requestClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, requestClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-y-0 left-1/2 z-[65] flex w-full max-w-[430px] -translate-x-1/2 items-end justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || title}
    >
      <button
        type="button"
        aria-label="Close sheet"
        disabled={disableClose}
        onClick={requestClose}
        className={`absolute inset-0 z-[65] cursor-default bg-[#302421]/45 ${
          closing ? "tm-plasma-scrim-out" : "tm-plasma-scrim-in"
        }`}
      />

      <div
        className={`relative z-[70] flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-[28px] border border-[#E6E1DE] bg-white ${
          closing ? "tm-plasma-sheet-out" : "tm-plasma-sheet-in"
        }`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#EFECE9] px-5 pt-3.5 pb-3 text-left">
          <div className="min-w-0 flex-1">
            {statusBadge && (
              <span className="tm-plasma-badge mb-1.5 inline-flex items-center rounded-lg bg-[#FEECEB] px-2 py-0.5 text-[10.5px] font-bold text-[#E63E32]">
                {statusBadge}
              </span>
            )}
            <h2 className="font-display text-[17px] font-extrabold leading-tight text-[#302421]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[12px] text-[#6B625E]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={disableClose}
            onClick={requestClose}
            className="tm-plasma-badge tm-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] disabled:opacity-50"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="tm-plasma-stagger min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-[#EFECE9] bg-white px-5 pt-3 pb-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
