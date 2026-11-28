"use client";

import React from "react";
import { useDemoApp } from "@/components/DemoAppProvider";

export function FloatingHandyFAB({
  hasBottomNav = true,
}: {
  hasBottomNav?: boolean;
}) {
  const { quickChatOpen, setQuickChatOpen } = useDemoApp();

  if (quickChatOpen) return null;

  return (
    <button
      type="button"
      onClick={() => setQuickChatOpen(true)}
      aria-label="Open Ask Handy quick chat"
      className={`fixed z-40 h-12 w-12 cursor-pointer rounded-[14px] border border-[#E6E1DE] bg-white transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] md:h-[54px] md:w-[54px] md:bottom-6 md:right-6 ${
        hasBottomNav
          ? "bottom-[calc(86px+env(safe-area-inset-bottom))] right-4"
          : "bottom-[calc(16px+env(safe-area-inset-bottom))] right-4"
      }`}
    >
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[12px] p-1">
        <img
          src="/mascot/handy-idle.png"
          alt="Ask Handy 3D"
          width={48}
          height={48}
          className="h-full w-full object-contain pointer-events-none"
        />
      </span>
      <span
        aria-hidden="true"
        className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#E63E32]"
      />
    </button>
  );
}
