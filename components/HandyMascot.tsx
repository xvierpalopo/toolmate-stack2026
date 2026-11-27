"use client";

import React from "react";

export type HandyPose =
  | "idle"
  | "curious"
  | "alert"
  | "happy"
  | "panic"
  | "waiting"
  | "talking"
  | "thumbsup";

export function HandyMascot({
  pose = "idle",
  size = 84,
  animTrigger,
  panicShake = false,
  className = "",
}: {
  pose?: HandyPose;
  size?: number;
  animTrigger?: string | number;
  panicShake?: boolean;
  className?: string;
}) {
  const triggerKey = `${pose}-${animTrigger ?? ""}`;

  return (
    <div
      key={triggerKey}
      style={{ width: size, height: size }}
      className={`relative inline-flex items-end justify-center shrink-0 select-none ${
        panicShake ? "animate-handy-panic" : "animate-handy-hop"
      } ${className}`}
    >
      <img
        src={`/mascot/handy-${pose}.svg`}
        alt={`Handy mascot (${pose})`}
        width={size}
        height={size}
        className="h-full w-full object-contain pointer-events-none animate-handy-breathe"
      />
    </div>
  );
}

export function WaitingDots({ color = "#E63E32" }: { color?: string }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label="Thinking">
      {[0, 1, 2].map((idx) => (
        <span
          key={idx}
          style={{
            backgroundColor: color,
            animationDelay: `${idx * 160}ms`,
          }}
          className="h-1.5 w-1.5 rounded-full animate-waiting-dot"
        />
      ))}
    </span>
  );
}
