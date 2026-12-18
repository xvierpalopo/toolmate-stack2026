"use client";

import { useSyncExternalStore } from "react";

export const ONBOARDING_DONE_KEY = "toolmate_onboarding_done";
export const TOUR_DONE_KEY = "toolmate_tour_done";
export const TECH_TOUR_DONE_KEY = "toolmate_tech_tour_done";
export const TECH_GUIDE_DISMISSED_KEY = "toolmate_tech_guide_dismissed";
const TECH_TOUR_DEMO_SUPPRESS_KEY = "toolmate_tech_tour_demo_suppress";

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

export function resetTechTour(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TECH_TOUR_DONE_KEY);
    window.sessionStorage.removeItem(TECH_TOUR_DEMO_SUPPRESS_KEY);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(SYNC_EVENT));
}

export function suppressTechTourForDemoJump(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(TECH_TOUR_DEMO_SUPPRESS_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

export function isTechTourDemoSuppressed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(TECH_TOUR_DEMO_SUPPRESS_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearTechTourDemoSuppress(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(TECH_TOUR_DEMO_SUPPRESS_KEY);
  } catch {
    // Ignore storage errors
  }
}
