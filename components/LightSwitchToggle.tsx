"use client";

import React from "react";
import { useTheme } from "@/components/ThemeProvider";

export function LightSwitchToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <section
      aria-label="Appearance theme"
      className={`flex flex-col items-center py-4 text-center ${className}`}
    >
      <p className="font-display text-[15px] font-bold text-[var(--text-primary)]">
        Light or dark mode?
      </p>
      <p className="mt-1 text-[12.5px] font-normal text-[var(--text-secondary)]">
        Flip the breaker anytime
      </p>

      {/* 2.5D Tactile MCB / Circuit Breaker Lever Switch */}
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label={
          isLight
            ? "Light mode ON. Flip breaker down for dark mode"
            : "Dark mode OFF. Flip breaker up for light mode"
        }
        data-testid="light-switch-toggle"
        data-state={isLight ? "on" : "off"}
        onClick={toggleTheme}
        className="tm-tactile tm-mcb-housing mt-4 flex cursor-pointer flex-col items-center justify-between focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--text-primary)]"
      >
        {/* Top DIN terminal screw detail */}
        <span aria-hidden="true" className="tm-mcb-screw" />

        {/* Recessed vertical breaker track */}
        <span
          aria-hidden="true"
          className="tm-mcb-track relative flex h-[86px] w-[62px] flex-col items-center justify-between overflow-hidden rounded-[12px] px-1.5 py-2"
        >
          {/* Top indicator window (revealed when lever is DOWN / OFF) */}
          <span
            data-testid="mcb-off-window"
            className={`tm-mcb-indicator flex h-[22px] w-full items-center justify-center rounded-[6px] text-[10px] font-extrabold tracking-[0.12em] uppercase transition-opacity duration-200 ${
              isLight ? "opacity-20" : "tm-mcb-indicator-off opacity-100"
            }`}
          >
            OFF
          </span>

          {/* Bottom indicator window (revealed when lever is UP / ON) */}
          <span
            data-testid="mcb-on-window"
            className={`tm-mcb-indicator flex h-[22px] w-full items-center justify-center rounded-[6px] text-[10px] font-extrabold tracking-[0.12em] uppercase transition-opacity duration-200 ${
              isLight ? "tm-mcb-indicator-on opacity-100" : "opacity-20"
            }`}
          >
            ON
          </span>

          {/* Sliding 2.5D MCB Lever Handle */}
          <span
            data-testid="mcb-lever"
            data-state={isLight ? "on" : "off"}
            className="tm-mcb-lever absolute top-1/2 left-1/2 flex h-[38px] w-[52px] flex-col items-center justify-center gap-[3.5px] rounded-[8px]"
          >
            <span className="tm-mcb-grip-rib" />
            <span className="tm-mcb-grip-rib" />
            <span className="tm-mcb-grip-rib" />
          </span>
        </span>

        {/* Bottom DIN terminal screw detail */}
        <span aria-hidden="true" className="tm-mcb-screw" />
      </button>

      <span className="mt-2.5 text-[11px] font-bold tracking-wide text-[var(--text-secondary)]">
        {isLight ? "Light Mode · ON" : "Dark Mode · OFF"}
      </span>
    </section>
  );
}
