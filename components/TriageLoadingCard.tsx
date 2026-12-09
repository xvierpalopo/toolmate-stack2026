"use client";

import React, { useEffect, useState } from "react";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";

const DEFAULT_MESSAGES = [
  "Checking photo for electrical and water hazards...",
  "Matching Depok trade category and required tools...",
  "Estimating fair local repair price range...",
];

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
      <div className={className}>
        <ToolParadeLoader size="sm" label={title} />
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-6 text-center ${className}`}
    >
      <ToolParadeLoader size="md" label={title} />

      <div className="mt-1.5 flex min-h-[40px] items-center justify-center">
        <p
          className={`text-[12.5px] leading-snug text-[var(--text-secondary)] transition-opacity duration-150 ${
            fading ? "opacity-0" : "opacity-100"
          }`}
        >
          {messages[msgIdx % messages.length]}
        </p>
      </div>
    </div>
  );
}
