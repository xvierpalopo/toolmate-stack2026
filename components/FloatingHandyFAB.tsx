"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";

export function FloatingHandyFAB({
  hasBottomNav = true,
}: {
  hasBottomNav?: boolean;
}) {
  const pathname = usePathname();
  const { tr } = useLanguage();
  const { quickChatOpen, setQuickChatOpen, onlineConsultOpen } = useDemoApp();

  const hiddenOnRoute =
    pathname === "/checkout" ||
    pathname === "/profile" ||
    pathname === "/tech/schedule";

  useEffect(() => {
    function handleOpenHandy() {
      if (onlineConsultOpen || hiddenOnRoute) return;
      if (!quickChatOpen) {
        setQuickChatOpen(true);
      }
    }
    window.addEventListener("toolmate:open-handy-ai", handleOpenHandy);
    return () => {
      window.removeEventListener("toolmate:open-handy-ai", handleOpenHandy);
    };
  }, [onlineConsultOpen, hiddenOnRoute, quickChatOpen, setQuickChatOpen]);

  if (quickChatOpen || onlineConsultOpen || hiddenOnRoute) {
    return null;
  }

  return (
    <div
      className={`pointer-events-none fixed left-1/2 z-40 flex w-full max-w-[var(--tm-shell-w)] -translate-x-1/2 justify-end px-4 ${
        hasBottomNav
          ? "bottom-[calc(84px+env(safe-area-inset-bottom))]"
          : "bottom-[calc(16px+env(safe-area-inset-bottom))]"
      }`}
    >
      <button
        type="button"
        data-tour="handy-fab"
        onClick={() => setQuickChatOpen(true)}
        aria-label={tr("Open Ask Handy quick chat", "Buka chat cepat Tanya Handy")}
        className="tm-tactile pointer-events-auto relative h-12 w-12 cursor-pointer rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-card)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
      >
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[12px] p-1">
          <Image
            src="/mascot/handy-idle.png"
            alt="Ask Handy"
            width={48}
            height={48}
            unoptimized
            className="h-full w-full object-contain pointer-events-none"
          />
        </span>
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-card)] bg-[var(--accent-primary)]"
        />
      </button>
    </div>
  );
}
