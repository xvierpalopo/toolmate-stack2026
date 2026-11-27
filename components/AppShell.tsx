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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { activeRole, bookingStage, preferences } = useDemoApp();

  const hideNav = HIDE_NAV_ROUTES.has(pathname);

  // Floating Handy FAB appears on spacious homeowner screens (02, 03, 08A, 09)
  const isSpaciousHomeownerScreen =
    activeRole === "homeowner" &&
    (pathname === "/home" ||
      pathname === "/profile" ||
      (pathname === "/bookings" && bookingStage === "waiting_confirmation") ||
      pathname === "/bookings/complete");

  return (
    <div
      className={`min-h-[100dvh] w-full max-w-full overflow-x-clip flex flex-col bg-[#FFF8F5] ${
        !preferences.subtleAnimations ? "reduce-motion-mode" : ""
      }`}
    >
      {!hideNav && <TopNavBar />}

      <div
        key={pathname}
        className={`flex-1 flex flex-col w-full min-w-0 animate-screen-enter ${
          hideNav ? "" : "pb-28 md:pb-12"
        }`}
      >
        {children}
      </div>

      {!hideNav && <BottomNav />}
      {isSpaciousHomeownerScreen && preferences.showFloatingHandy && (
        <FloatingHandyFAB />
      )}
      <HandyQuickChatSheet />
      <LocationPickerModal />
    </div>
  );
}
