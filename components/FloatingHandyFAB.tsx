"use client";

import React from "react";
import { useDemoApp } from "@/components/DemoAppProvider";

export function FloatingHandyFAB() {
  const { quickChatOpen, setQuickChatOpen } = useDemoApp();

  if (quickChatOpen) return null;

  return (
    <button
      type="button"
      onClick={() => setQuickChatOpen(true)}
      aria-label="Open Ask Handy quick chat"
      className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-30 h-[54px] w-[54px] cursor-pointer rounded-full border border-[#FFD5CF] bg-white shadow-fab animate-fab-float transition-transform active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#E63E32]"
    >
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
        <img
          src="/mascot/handy-idle.svg"
          alt="Ask Handy"
          width={68}
          height={68}
          className="h-[68px] w-[68px] translate-y-1.5 object-contain pointer-events-none"
        />
      </span>
      <span
        aria-hidden="true"
        className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#E63E32]"
      />
    </button>
  );
}
