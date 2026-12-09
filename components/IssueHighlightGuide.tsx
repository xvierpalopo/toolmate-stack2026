"use client";

import React, { useEffect, useState } from "react";

export interface HighlightZone {
  id: string;
  label: string;
  placeholder: string;
  /** Transform coordinates inside the 112x64 schematic SVG card */
  x: number;
  y: number;
  sx: number;
  sy: number;
}

export const ISSUE_HIGHLIGHT_ZONES: HighlightZone[] = [
  {
    id: "unit",
    label: "Unit & Room",
    placeholder: "e.g., Bedroom AC indoor unit leaking water...",
    x: 8,
    y: 8,
    sx: 0.72,
    sy: 0.24,
  },
  {
    id: "symptom",
    label: "Visible Symptom",
    placeholder: "e.g., Blowing warm air with steady drip...",
    x: 8,
    y: 25,
    sx: 0.86,
    sy: 0.24,
  },
  {
    id: "hazard",
    label: "Nearby Hazard",
    placeholder: "e.g., Water dripping right above wall socket...",
    x: 8,
    y: 42,
    sx: 0.64,
    sy: 0.24,
  },
];

/**
 * LEGO Package Address Highlight adapted to ToolMate Flat V3.
 * Flat 2D SVG label illustration with a single GPU-transformed #E63E32 highlight frame
 * synced to crossfading example hints.
 */
export function IssueHighlightGuide({
  paused = false,
  activeIndex,
  onIndexChange,
}: {
  paused?: boolean;
  activeIndex: number;
  onIndexChange: (nextIndex: number) => void;
}) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let swapTimer: number | null = null;
    const id = window.setInterval(() => {
      setFading(true);
      swapTimer = window.setTimeout(() => {
        onIndexChange((activeIndex + 1) % ISSUE_HIGHLIGHT_ZONES.length);
        setFading(false);
      }, 120);
    }, 2400);

    return () => {
      window.clearInterval(id);
      if (swapTimer !== null) window.clearTimeout(swapTimer);
    };
  }, [paused, activeIndex, onIndexChange]);

  const zone = ISSUE_HIGHLIGHT_ZONES[activeIndex] || ISSUE_HIGHLIGHT_ZONES[0];

  return (
    <div className="mt-2 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 text-left">
      {/* 2D Flat Schematic Label Card + GPU FLIP Highlight Frame */}
      <div
        aria-hidden="true"
        className="relative h-[64px] w-[112px] shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
      >
        <svg
          width="112"
          height="64"
          viewBox="0 0 112 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
        >
          <rect x="4" y="4" width="104" height="56" rx="6" fill="#FFFFFF" stroke="#E6E1DE" />
          {/* Row 1: Unit */}
          <rect x="11" y="12" width="54" height="5" rx="2.5" fill="#D6CFCA" />
          <rect x="11" y="19" width="32" height="3" rx="1.5" fill="#EFECE9" />
          {/* Row 2: Symptom */}
          <rect x="11" y="29" width="76" height="5" rx="2.5" fill="#D6CFCA" />
          <rect x="11" y="36" width="48" height="3" rx="1.5" fill="#EFECE9" />
          {/* Row 3: Hazard */}
          <rect x="11" y="46" width="44" height="5" rx="2.5" fill="#E6E1DE" />
          <circle cx="95" cy="48.5" r="4" fill="#FEECEB" stroke="#E63E32" strokeWidth="1.2" />
        </svg>

        <div
          style={{
            width: 112,
            height: 64,
            transformOrigin: "0 0",
            transform: `translate3d(${zone.x}px, ${zone.y}px, 0) scale(${zone.sx}, ${zone.sy})`,
            transition:
              "transform 350ms cubic-bezier(0.22, 1.12, 0.36, 1)",
          }}
          className="pointer-events-none absolute top-0 left-0 rounded-md border-[2.5px] border-[var(--accent-primary)] bg-[var(--accent-tint)]/35"
        />
      </div>

      {/* Synchronized Crossfade Hint & Zone Pills */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1">
          {ISSUE_HIGHLIGHT_ZONES.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onIndexChange(idx)}
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                  active
                    ? "bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                    : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <p
          className={`mt-1.5 truncate text-[11.5px] font-medium text-[var(--text-secondary)] transition-opacity duration-200 ${
            fading ? "opacity-0" : "opacity-100"
          }`}
        >
          {zone.placeholder}
        </p>
      </div>
    </div>
  );
}
