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
      className={`fixed z-30 h-12 w-12 cursor-pointer rounded-full border border-[#FFD5CF] bg-white shadow-fab animate-fab-float transition-transform active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#E63E32] @3xl:h-[54px] @3xl:w-[54px] @3xl:bottom-6 @3xl:right-6 ${
        hasBottomNav ? "bottom-[96px] right-3.5" : "bottom-4 right-3.5"
      }`}
    >
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
        <img
          src="/mascot/handy-idle.svg"
          alt="Ask Handy"
          width={64}
          height={64}
          className="h-14 w-14 @3xl:h-[68px] @3xl:w-[68px] translate-y-1.5 object-contain pointer-events-none"
        />
      </span>
      <span
        aria-hidden="true"
        className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#E63E32]"
      />
    </button>
  );
}
