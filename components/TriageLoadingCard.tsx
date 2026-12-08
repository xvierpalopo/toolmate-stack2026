"use client";

import React, { useEffect, useState } from "react";

const DEFAULT_MESSAGES = [
  "Checking photo for electrical and water hazards...",
  "Matching Depok trade category and required tools...",
  "Estimating fair local repair price range...",
];

/**
 * Uber conveyor-style rhythmic loader adapted to ToolMate Flat V3.
 * Pure CSS transform/opacity keyframes with fixed status height to avoid CLS.
 */
export function TriageLoadingCard({
  variant = "full",
  title = "Handy is reviewing your issue",
  messages = DEFAULT_MESSAGES,
  className = "",
}: {
  variant?: "full" | "compact";
  title?: string;
  messages?: string[];
  className?: string;
}) {
  const [msgIdx, setMsgIdx] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (variant !== "full" || messages.length <= 1) return;
    let swapTimer: number | null = null;
    const interval = window.setInterval(() => {
      setFading(true);
      swapTimer = window.setTimeout(() => {
        setMsgIdx((prev) => (prev + 1) % messages.length);
        setFading(false);
      }, 200);
    }, 2600);

    return () => {
      window.clearInterval(interval);
      if (swapTimer !== null) window.clearTimeout(swapTimer);
    };
  }, [variant, messages.length]);

  if (variant === "compact") {
    return (
      <span
        className={`inline-flex min-h-[18px] items-center gap-2 text-xs font-semibold leading-[18px] text-[#6B625E] ${className}`}
        role="status"
        aria-live="polite"
      >
        <span
          aria-hidden="true"
          className="relative inline-flex h-4 w-9 shrink-0 items-center justify-center"
        >
          <span className="tm-uber-square absolute h-2.5 w-2.5 rounded-[3px] bg-[#302421]" />
          <span className="tm-uber-circle absolute h-2.5 w-2.5 rounded-full bg-[#E63E32]" />
          <span className="tm-uber-accent absolute h-1.5 w-1.5 rounded-full bg-[#302421]" />
        </span>
        <span>{title}</span>
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border border-[#E6E1DE] bg-white px-5 py-6 text-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="relative mx-auto flex h-10 w-20 items-center justify-center"
      >
        <span className="tm-uber-square absolute h-4 w-4 rounded-[5px] bg-[#302421]" />
        <span className="tm-uber-circle absolute h-4 w-4 rounded-full bg-[#E63E32]" />
        <span className="tm-uber-accent absolute h-2 w-2 rounded-full bg-[#302421]" />
      </div>

      <h3 className="mt-3 font-display text-[15px] font-extrabold text-[#302421]">
        {title}
      </h3>

      <div className="mt-1.5 flex min-h-[40px] items-center justify-center">
        <p
          className={`text-[12.5px] leading-snug text-[#6B625E] transition-opacity duration-150 ${
            fading ? "opacity-0" : "opacity-100"
          }`}
        >
          {messages[msgIdx % messages.length]}
        </p>
      </div>
    </div>
  );
}
