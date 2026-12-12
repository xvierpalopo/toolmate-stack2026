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
import { isTechnicianPendingVerification } from "@/lib/auth";

const HIDE_NAV_ROUTES = new Set([
  "/",
  "/demo",
  "/signup",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-email",
  "/tech/pending-verification",
  "/checkout",
]);
const HIDE_FAB_ROUTES = new Set([
  "/",
  "/demo",
  "/signup",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-email",
  "/tech/pending-verification",
]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { authUser, preferences } = useDemoApp();

  const isAdminRoute = pathname.startsWith("/admin");
  const isTechPendingLocked =
    pathname.startsWith("/tech") && isTechnicianPendingVerification(authUser);
  const motionClass = !preferences.subtleAnimations ? "reduce-motion-mode" : "";

  if (isAdminRoute) {
    return (
      <div
        data-testid="admin-desktop-shell"
        className={`min-h-dvh w-full overflow-x-clip bg-[var(--bg-canvas)] ${motionClass}`}
      >
        <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col min-w-0">
          {children}
        </div>
      </div>
    );
  }

  const hideNav = HIDE_NAV_ROUTES.has(pathname) || isTechPendingLocked;
  const showFab =
    !HIDE_FAB_ROUTES.has(pathname) &&
    !isTechPendingLocked &&
    preferences.showFloatingHandy;

  const contentPadding = !hideNav
    ? "pb-28"
    : pathname === "/checkout"
      ? "pb-24"
      : "";

  return (
    <div
      className={`min-h-dvh w-full tm-shell-outer ${motionClass}`}
    >
      <div className="relative mx-auto flex min-h-dvh flex-col overflow-x-clip bg-[var(--bg-canvas)] tm-shell-frame tm-shell-bordered">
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
