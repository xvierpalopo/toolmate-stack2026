"use client";

import React from "react";

type LockSize = "sm" | "md" | "lg";

const SIZE_MAP: Record<LockSize, { box: number; svg: number }> = {
  sm: { box: 36, svg: 24 },
  md: { box: 56, svg: 38 },
  lg: { box: 88, svg: 58 },
};

/**
 * Flat V3 2D padlock adapted from the Aave 3D Lock motion spec.
 * Pure CSS transform keyframes on #lock-shackle and #lock-body.
 */
export function EscrowLockBadge({
  size = "md",
  className = "",
}: {
  size?: LockSize;
  className?: string;
}) {
  const { box, svg } = SIZE_MAP[size];

  return (
    <span
      style={{ width: box, height: box }}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl border border-[#F8C9C5] bg-[#FEECEB] ${className}`}
      aria-hidden="true"
    >
      <svg
        width={svg}
        height={svg}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        <g id="lock-shackle" className="tm-lock-shackle">
          <path
            d="M21 30V21C21 14.9249 25.9249 10 32 10C38.0751 10 43 14.9249 43 21V30"
            stroke="#302421"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        </g>
        <g id="lock-body" className="tm-lock-body">
          <rect
            x="14"
            y="28"
            width="36"
            height="27"
            rx="8"
            fill="#FFFFFF"
            stroke="#302421"
            strokeWidth="3.2"
          />
          <circle cx="32" cy="39.5" r="3.6" fill="#E63E32" />
          <path
            d="M32 42.5V47.5"
            stroke="#E63E32"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </span>
  );
}
