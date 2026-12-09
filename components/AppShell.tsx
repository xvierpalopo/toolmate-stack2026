"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { useDemoApp } from "@/components/DemoAppProvider";
import { BottomNav } from "@/components/BottomNav";
import { FloatingHandyFAB } from "@/components/FloatingHandyFAB";
import { HandyQuickChatSheet } from "@/components/HandyQuickChatSheet";
import { LocationPickerModal } from "@/components/LocationPickerModal";
import { OnboardingModal } from "@/components/OnboardingModal";
import { GuidedTourCoachmark } from "@/components/GuidedTourCoachmark";
import { DemoToolsDrawer } from "@/components/DemoToolsDrawer";

const HIDE_NAV_ROUTES = new Set([
  "/",
  "/demo",
  "/signup",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/checkout",
]);
const HIDE_FAB_ROUTES = new Set([
  "/",
  "/demo",
  "/signup",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { preferences } = useDemoApp();

  const hideNav = HIDE_NAV_ROUTES.has(pathname);
  const showFab =
    !HIDE_FAB_ROUTES.has(pathname) && preferences.showFloatingHandy;

  const motionClass = !preferences.subtleAnimations ? "reduce-motion-mode" : "";
  const contentPadding = !hideNav
    ? "pb-28"
    : pathname === "/checkout"
      ? "pb-24"
      : "";

  return (
    <div
      className={`min-h-dvh w-full bg-[var(--bg-canvas)] md:bg-[var(--bg-backdrop)] ${motionClass}`}
    >
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-clip bg-[var(--bg-canvas)] md:border-x md:border-[var(--border-subtle)]">
        <div
          key={pathname}
          className={`flex flex-1 flex-col w-full min-w-0 ${contentPadding}`}
        >
          {children}
        </div>

        {!hideNav && <BottomNav />}
        {showFab && <FloatingHandyFAB hasBottomNav={!hideNav} />}
        <HandyQuickChatSheet />
        <LocationPickerModal />
        <OnboardingModal />
        <GuidedTourCoachmark />
        <DemoToolsDrawer />
      </div>
    </div>
  );
}
