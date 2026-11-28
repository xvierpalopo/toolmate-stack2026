"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useDemoApp } from "@/components/DemoAppProvider";
import { TopNavBar } from "@/components/TopNavBar";
import { BottomNav } from "@/components/BottomNav";
import { FloatingHandyFAB } from "@/components/FloatingHandyFAB";
import { HandyQuickChatSheet } from "@/components/HandyQuickChatSheet";
import { LocationPickerModal } from "@/components/LocationPickerModal";
import { DisplayModeFooterSwitcher } from "@/components/DisplayModeSwitcher";

const HIDE_NAV_ROUTES = new Set(["/", "/demo", "/signup", "/checkout"]);
const HIDE_FAB_ROUTES = new Set(["/", "/demo", "/signup"]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { preferences, viewMode } = useDemoApp();
  const frameScrollRef = useRef<HTMLDivElement>(null);

  const hideNav = HIDE_NAV_ROUTES.has(pathname);
  const showFab =
    !HIDE_FAB_ROUTES.has(pathname) && preferences.showFloatingHandy;
  const isMobilePreview = viewMode === "mobile-preview";

  useEffect(() => {
    if (frameScrollRef.current) {
      frameScrollRef.current.scrollTop = 0;
    }
  }, [pathname, viewMode]);

  const motionClass = !preferences.subtleAnimations ? "reduce-motion-mode" : "";
  const contentPadding = !hideNav
    ? "pb-36 @3xl:pb-16"
    : pathname === "/checkout"
      ? "pb-24 @3xl:pb-12"
      : "";

  if (isMobilePreview) {
    return (
      <div
        className={`min-h-[100dvh] w-full flex flex-col bg-[#FFF8F5] md:bg-[#F5ECE8] md:items-center md:justify-center md:px-4 md:pt-4 md:pb-2 ${motionClass}`}
      >
        <div
          data-view-mode="mobile-preview"
          className="@container relative flex w-full min-h-[100dvh] flex-col bg-[#FFF8F5] md:min-h-0 md:w-[430px] md:max-w-[95vw] md:h-[min(840px,calc(100dvh-76px))] md:rounded-[32px] md:border md:border-[#EFE3DE] md:shadow-[0_24px_60px_rgba(48,36,33,0.16)] md:overflow-hidden md:transform-gpu"
        >
          <div
            ref={frameScrollRef}
            className="flex flex-1 min-h-0 flex-col overflow-y-auto overflow-x-clip"
          >
            {!hideNav && <TopNavBar />}
            <div
              key={pathname}
              className={`flex-1 flex flex-col w-full min-w-0 animate-screen-enter ${contentPadding}`}
            >
              {children}
            </div>
          </div>

          {!hideNav && <BottomNav />}
          {showFab && <FloatingHandyFAB hasBottomNav={!hideNav} />}
          <HandyQuickChatSheet />
          <LocationPickerModal />
        </div>

        <DisplayModeFooterSwitcher />
      </div>
    );
  }

  return (
    <div
      data-view-mode="desktop"
      className={`@container min-h-[100dvh] w-full max-w-full overflow-x-clip flex flex-col bg-[#FFF8F5] ${motionClass}`}
    >
      {!hideNav && <TopNavBar />}

      <div
        key={pathname}
        className={`flex-1 flex flex-col w-full min-w-0 animate-screen-enter ${contentPadding}`}
      >
        {children}
      </div>

      <DisplayModeFooterSwitcher />

      {!hideNav && <BottomNav />}
      {showFab && <FloatingHandyFAB hasBottomNav={!hideNav} />}
      <HandyQuickChatSheet />
      <LocationPickerModal />
    </div>
  );
}
