"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { useDemoApp } from "@/components/DemoAppProvider";
import { TopNavBar } from "@/components/TopNavBar";
import { BottomNav } from "@/components/BottomNav";
import { FloatingHandyFAB } from "@/components/FloatingHandyFAB";
import { HandyQuickChatSheet } from "@/components/HandyQuickChatSheet";
import { LocationPickerModal } from "@/components/LocationPickerModal";

const HIDE_NAV_ROUTES = new Set(["/", "/demo", "/signup", "/checkout"]);
const HIDE_FAB_ROUTES = new Set(["/", "/demo", "/signup"]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { preferences } = useDemoApp();

  const hideNav = HIDE_NAV_ROUTES.has(pathname);
  const showFab =
    !HIDE_FAB_ROUTES.has(pathname) && preferences.showFloatingHandy;

  const motionClass = !preferences.subtleAnimations ? "reduce-motion-mode" : "";
  const contentPadding = !hideNav
    ? "pb-28 md:pb-12"
    : pathname === "/checkout"
      ? "pb-24 md:pb-12"
      : "";

  return (
    <div
      className={`min-h-[100dvh] w-full max-w-full overflow-x-clip flex flex-col bg-[#F6F6F6] ${motionClass}`}
    >
      {!hideNav && <TopNavBar />}

      <div
        key={pathname}
        className={`flex-1 flex flex-col w-full min-w-0 ${contentPadding}`}
      >
        {children}
      </div>

      {!hideNav && <BottomNav />}
      {showFab && <FloatingHandyFAB hasBottomNav={!hideNav} />}
      <HandyQuickChatSheet />
      <LocationPickerModal />
    </div>
  );
}
