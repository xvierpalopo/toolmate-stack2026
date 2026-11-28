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
    ? "pb-28 @3xl:pb-12"
    : pathname === "/checkout"
      ? "pb-24 @3xl:pb-12"
      : "";

  if (isMobilePreview) {
    return (
      <div
        className={`min-h-[100dvh] w-full flex flex-col bg-[#F6F6F6] md:bg-[#EAE6E3] md:items-center md:justify-center md:px-4 md:pt-4 md:pb-2 ${motionClass}`}
      >
        <div
          data-view-mode="mobile-preview"
          className="@container relative flex w-full min-h-[100dvh] flex-col bg-[#F6F6F6] md:min-h-0 md:w-[430px] md:max-w-[95vw] md:h-[min(840px,calc(100dvh-76px))] md:rounded-[32px] md:border md:border-[#D6CFCB] md:overflow-hidden md:transform-gpu"
        >
          <div
            ref={frameScrollRef}
            className="flex flex-1 min-h-0 flex-col overflow-y-auto overflow-x-clip bg-[#F6F6F6]"
          >
            {!hideNav && <TopNavBar />}
            <div
              key={pathname}
              className={`flex-1 flex flex-col w-full min-w-0 ${contentPadding}`}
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
      className={`@container min-h-[100dvh] w-full max-w-full overflow-x-clip flex flex-col bg-[#F6F6F6] ${motionClass}`}
    >
      {!hideNav && <TopNavBar />}

      <div
        key={pathname}
        className={`flex-1 flex flex-col w-full min-w-0 ${contentPadding}`}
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
