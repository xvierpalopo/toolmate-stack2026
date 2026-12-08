"use client";

import { useSyncExternalStore } from "react";

export const ONBOARDING_DONE_KEY = "toolmate_onboarding_done";
export const TOUR_DONE_KEY = "toolmate_tour_done";

const SYNC_EVENT = "toolmate:onboarding-sync";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(SYNC_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SYNC_EVENT, handler);
  };
}

export function useStorageFlag(key: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (typeof window === "undefined") return true;
      try {
        return window.localStorage.getItem(key) === "true";
      } catch {
        return true;
      }
    },
    () => true
  );
}

export function setStorageFlag(key: string, done: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (done) {
      window.localStorage.setItem(key, "true");
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
  window.dispatchEvent(new Event(SYNC_EVENT));
}

export function resetOnboardingAndTour(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ONBOARDING_DONE_KEY);
    window.localStorage.removeItem(TOUR_DONE_KEY);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(SYNC_EVENT));
}
