"use client";

import React from "react";
import { useTheme } from "@/components/ThemeProvider";

export function LightSwitchToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <section
      aria-label="Display lighting"
      className={`flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 text-left ${className}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor: isLight ? "#E63E32" : "#F59E0B",
              boxShadow: isLight
                ? "0 0 8px rgba(230, 62, 50, 0.45)"
                : "0 0 8px rgba(245, 158, 11, 0.45)",
            }}
          />
          <span className="font-display text-[14px] font-bold text-[var(--text-primary)]">
            {isLight ? "Lights On" : "Night Mode"}
          </span>
        </div>
        <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
          {isLight
            ? "Bright view for daytime repairs"
            : "Warm dark view for low light"}
        </p>
      </div>

      {/* 2.5D Tactile Wall Rocker Switch */}
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label={
          isLight
            ? "Lights On. Flip switch to Night Mode"
            : "Night Mode. Flip switch to Lights On"
        }
        data-testid="light-switch-toggle"
        onClick={toggleTheme}
        className="tm-tactile tm-switch-plate group relative flex h-[60px] w-[50px] shrink-0 cursor-pointer flex-col items-center justify-between rounded-[12px] p-[5px] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
      >
        {/* Top faceplate screw */}
        <span
          aria-hidden="true"
          className="h-[3.5px] w-[3.5px] rounded-full bg-[var(--border-strong)] opacity-80"
        />

        {/* Recessed switch well + 2.5D rocker paddle */}
        <span
          aria-hidden="true"
          className="tm-switch-well relative flex h-[38px] w-[26px] items-center justify-center rounded-[6px] p-[2px]"
        >
          <span
            data-state={isLight ? "on" : "off"}
            className="tm-switch-rocker relative flex h-full w-full flex-col items-center justify-between rounded-[4px] py-[4px]"
          >
            {/* Warm LED indicator pip */}
            <span
              className="tm-switch-led h-[4px] w-[8px] rounded-full"
              style={{
                backgroundColor: isLight ? "#E63E32" : "#F59E0B",
                opacity: isLight ? 1 : 0.35,
                boxShadow: isLight
                  ? "0 0 6px rgba(230, 62, 50, 0.7)"
                  : "0 0 4px rgba(245, 158, 11, 0.35)",
              }}
            />
            {/* Tactile grip line */}
            <span
              className="h-[1.5px] w-[10px] rounded-full"
              style={{
                backgroundColor: isLight
                  ? "rgba(48, 36, 33, 0.16)"
                  : "rgba(246, 242, 240, 0.18)",
              }}
            />
          </span>
        </span>

        {/* Bottom faceplate screw */}
        <span
          aria-hidden="true"
          className="h-[3.5px] w-[3.5px] rounded-full bg-[var(--border-strong)] opacity-80"
        />
      </button>
    </section>
  );
}
