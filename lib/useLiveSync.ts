"use client";

import { useEffect, useRef } from "react";

export interface UseLiveSyncOptions {
  onSync: () => Promise<void> | void;
  enabled: boolean;
  intervalMs?: number;
}

const FOCUS_THROTTLE_MS = 800;
const MAX_BACKOFF_MS = 30000;

/**
 * Lightweight zero-dependency live polling hook:
 * - Pauses automatically when tab is hidden
 * - Triggers on visibilitychange/focus with 800ms throttle
 * - Deduplicates in-flight calls
 * - Applies exponential backoff on consecutive errors (up to 30s)
 */
export function useLiveSync({
  onSync,
  enabled,
  intervalMs = 4500,
}: UseLiveSyncOptions): void {
  const onSyncRef = useRef(onSync);
  const inFlightRef = useRef(false);
  const lastTriggerMsRef = useRef(0);
  const errorStreakRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof document === "undefined") {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    let disposed = false;

    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const scheduleNext = () => {
      clearTimer();
      if (disposed || document.visibilityState !== "visible") return;
      const multiplier = Math.pow(2, Math.min(errorStreakRef.current, 4));
      const delay = Math.min(MAX_BACKOFF_MS, Math.max(1000, intervalMs) * multiplier);
      timerRef.current = window.setTimeout(() => {
        void runSync(false);
      }, delay);
    };

    const runSync = async (fromFocusEvent: boolean) => {
      if (disposed || document.visibilityState !== "visible") return;
      if (inFlightRef.current) return;

      const now = Date.now();
      if (fromFocusEvent) {
        if (now - lastTriggerMsRef.current < FOCUS_THROTTLE_MS) {
          return;
        }
        errorStreakRef.current = 0;
      }

      lastTriggerMsRef.current = now;
      inFlightRef.current = true;
      clearTimer();

      try {
        await onSyncRef.current();
        errorStreakRef.current = 0;
      } catch {
        errorStreakRef.current = Math.min(errorStreakRef.current + 1, 4);
      } finally {
        inFlightRef.current = false;
        if (!disposed) {
          scheduleNext();
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void runSync(true);
      } else {
        clearTimer();
      }
    };

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        void runSync(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    if (document.visibilityState === "visible") {
      scheduleNext();
    }

    return () => {
      disposed = true;
      clearTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [enabled, intervalMs]);
}
