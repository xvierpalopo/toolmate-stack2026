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
        Flip the switch anytime
      </p>

      {/* GoPay-inspired 2.5D Matte Wall Rocker Switch */}
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label={
          isLight
            ? "Light mode active. Flip switch to dark mode"
            : "Dark mode active. Flip switch to light mode"
        }
        data-testid="light-switch-toggle"
        onClick={toggleTheme}
        className="tm-tactile tm-switch-plate mt-4 flex cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--text-primary)]"
      >
        <span
          aria-hidden="true"
          className="tm-switch-well flex h-[68px] w-[46px] items-center justify-center rounded-[12px] p-[3px]"
        >
          <span
            data-state={isLight ? "on" : "off"}
            className="tm-switch-rocker flex h-full w-full flex-col items-center justify-between rounded-[9px] py-2.5"
          >
            <span
              className="h-[10px] w-[2px] rounded-full"
              style={{
                backgroundColor: isLight
                  ? "rgba(48, 36, 33, 0.22)"
                  : "rgba(246, 242, 240, 0.2)",
              }}
            />
            <span
              className="h-[1.5px] w-[14px] rounded-full"
              style={{
                backgroundColor: isLight
                  ? "rgba(48, 36, 33, 0.14)"
                  : "rgba(246, 242, 240, 0.14)",
              }}
            />
          </span>
        </span>
      </button>
    </section>
  );
}
