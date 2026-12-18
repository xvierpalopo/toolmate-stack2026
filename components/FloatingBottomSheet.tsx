"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { useLanguage } from "@/components/LanguageProvider";

export type BottomSheetCloseTrigger =
  | "button"
  | "backdrop"
  | "escape"
  | "swipe"
  | "footer";

export interface BottomSheetRenderHelpers {
  requestClose: () => void;
}

interface FloatingBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  statusBadge?: string;
  ariaLabel?: string;
  /** Sheet text comes from useLanguage(). */
  nativeI18n?: boolean;
  zIndexClass?: string;
  disableClose?: boolean;
  onBeforeClose?: (trigger?: BottomSheetCloseTrigger) => boolean;
  hasUnsavedChanges?: boolean;
  unsavedTitle?: string;
  unsavedMessage?: string;
  onDiscardChanges?: () => void;
  footer?:
    | React.ReactNode
    | ((helpers: BottomSheetRenderHelpers) => React.ReactNode);
  children: React.ReactNode;
}

function SheetFooterSlot({
  footer,
  onRequestClose,
}: {
  footer:
    | React.ReactNode
    | ((helpers: BottomSheetRenderHelpers) => React.ReactNode);
  onRequestClose: () => void;
}) {
  return (
    <div className="shrink-0 border-t border-[var(--border-divider)] bg-[var(--bg-card)] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      {typeof footer === "function"
        ? footer({ requestClose: onRequestClose })
        : footer}
    </div>
  );
}

/**
 * Canonical ToolMate Flat V3 BottomSheet:
 * - Flush edge-to-edge inside max-w-[430px] shell (zero left/right white gaps)
 * - 60fps slide-up/down animation
 * - Pointer swipe-down gesture from the top gray handle
 * - Built-in Unsaved Changes confirmation guard
 */
export function FloatingBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  statusBadge,
  ariaLabel,
  nativeI18n = true,
  zIndexClass = "z-[65]",
  disableClose = false,
  onBeforeClose,
  hasUnsavedChanges = false,
  unsavedTitle,
  unsavedMessage,
  onDiscardChanges,
  footer,
  children,
}: FloatingBottomSheetProps) {
  const { tr } = useLanguage();
  const resolvedUnsavedTitle =
    unsavedTitle ?? tr("Discard unsaved changes?", "Buang perubahan yang belum disimpan?");
  const resolvedUnsavedMessage =
    unsavedMessage ??
    tr(
      "You have unsaved updates in this sheet. Closing now will discard them.",
      "Ada perubahan yang belum disimpan. Jika ditutup sekarang, perubahan itu akan hilang."
    );
  const [closing, setClosing] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const closeTimerRef = useRef<number | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragStartTimeRef = useRef(0);
  const dragDeltaYRef = useRef(0);

  useBodyScrollLock(open);

  const resetSheetPosition = useCallback((animate: boolean) => {
    const el = sheetRef.current;
    if (!el) return;
    el.style.transition = animate
      ? "transform 240ms cubic-bezier(0.22, 1.12, 0.36, 1)"
      : "none";
    el.style.transform = "translate3d(0, 0, 0)";
  }, []);

  const performClose = useCallback(() => {
    if (disableClose || closing) return;
    setConfirmDiscardOpen(false);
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
    }, 185);
  }, [closing, disableClose, onClose]);

  const requestClose = useCallback(
    (trigger: BottomSheetCloseTrigger = "button") => {
      if (disableClose || closing) return;
      if (onBeforeClose && onBeforeClose(trigger) === false) {
        resetSheetPosition(true);
        return;
      }
      if (hasUnsavedChanges) {
        resetSheetPosition(true);
        setConfirmDiscardOpen(true);
        return;
      }
      performClose();
    },
    [closing, disableClose, hasUnsavedChanges, onBeforeClose, performClose, resetSheetPosition]
  );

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
        requestClose("escape");
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, requestClose]);

  function handleDragStart(e: React.PointerEvent<HTMLDivElement>) {
    if (disableClose || closing) return;
    draggingRef.current = true;
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = Date.now();
    dragDeltaYRef.current = 0;

    if (sheetRef.current) {
      sheetRef.current.style.transition = "none";
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failure
    }
  }

  function handleDragMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    const dy = Math.max(0, e.clientY - dragStartYRef.current);
    dragDeltaYRef.current = dy;
    if (sheetRef.current) {
      sheetRef.current.style.transform = `translate3d(0, ${dy}px, 0)`;
    }
  }

  function handleDragEnd() {
    if (!draggingRef.current) return;
    draggingRef.current = false;

    const dy = dragDeltaYRef.current;
    const elapsedMs = Math.max(1, Date.now() - dragStartTimeRef.current);
    const velocity = dy / elapsedMs;
    const shouldClose = dy > 90 || (dy > 36 && velocity > 0.45);

    if (shouldClose) {
      requestClose("swipe");
    } else {
      resetSheetPosition(true);
    }
  }

  if (!open) return null;

  const hasFooter = footer !== undefined && footer !== null && footer !== false;

  return (
    <div
      className={`fixed inset-y-0 left-1/2 ${zIndexClass} flex w-full max-w-[var(--tm-shell-w)] -translate-x-1/2 items-end justify-center`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || title}
      data-i18n-native={nativeI18n ? "true" : undefined}
    >
      <button
        type="button"
        aria-label={tr("Close sheet", "Tutup panel")}
        disabled={disableClose}
        onClick={() => requestClose("backdrop")}
        className={`absolute inset-0 z-0 cursor-default touch-none overscroll-contain bg-black/55 ${
          closing ? "tm-plasma-scrim-out" : "tm-plasma-scrim-in"
        }`}
      />

      <div
        ref={sheetRef}
        className={`relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t border-[var(--border-subtle)] bg-[var(--bg-card)] ${
          closing ? "tm-plasma-sheet-out" : "tm-plasma-sheet-in"
        }`}
      >
        {/* Swipe-Down Drag Handle */}
        <div
          role="presentation"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="flex h-7 w-full shrink-0 cursor-grab items-center justify-center touch-none select-none active:cursor-grabbing"
        >
          <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-divider)] px-5 pt-1 pb-3 text-left">
          <div className="min-w-0 flex-1">
            {statusBadge && (
              <span className="tm-plasma-badge mb-1.5 inline-flex items-center rounded-lg bg-[var(--accent-tint)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--accent-primary)]">
                {statusBadge}
              </span>
            )}
            <h2 className="font-display text-[17px] font-extrabold leading-tight text-[var(--text-primary)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            aria-label={tr("Close", "Tutup")}
            disabled={disableClose}
            onClick={() => requestClose("button")}
            className="tm-plasma-badge tm-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        {confirmDiscardOpen && (
          <div
            role="alertdialog"
            aria-label={resolvedUnsavedTitle}
            className="mx-5 mt-3 shrink-0 space-y-2.5 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3.5 text-left"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0 text-[var(--warning-fg)]"
              />
              <div className="min-w-0">
                <div className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                  {resolvedUnsavedTitle}
                </div>
                <p className="mt-0.5 text-[12px] leading-snug text-[var(--text-secondary)]">
                  {resolvedUnsavedMessage}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscardOpen(false)}
                className="flex h-9 flex-1 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {tr("Keep Editing", "Lanjut Mengedit")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDiscardChanges?.();
                  performClose();
                }}
                className="flex h-9 flex-1 items-center justify-center rounded-lg bg-[var(--accent-primary)] px-3 text-[12px] font-bold text-white"
              >
                {tr("Discard", "Buang")}
              </button>
            </div>
          </div>
        )}

        <div
          className={`tm-plasma-stagger min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 ${
            hasFooter
              ? ""
              : "pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          }`}
        >
          {children}
        </div>

        {hasFooter && (
          <SheetFooterSlot
            footer={footer}
            onRequestClose={() => requestClose("footer")}
          />
        )}
      </div>
    </div>
  );
}
