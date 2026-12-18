"use client";

import React from "react";
import Image from "next/image";
import { useLanguage } from "@/components/LanguageProvider";

export type HandyPose =
  | "idle"
  | "curious"
  | "alert"
  | "happy"
  | "panic"
  | "waiting"
  | "talking"
  | "chill"
  | "thumbsup";

export function HandyMascot({
  pose = "idle",
  size = 84,
  className = "",
}: {
  pose?: HandyPose;
  size?: number;
  animTrigger?: string | number;
  panicShake?: boolean;
  className?: string;
}) {
  const resolvedPose = pose === "thumbsup" ? "happy" : pose;
  const { tr } = useLanguage();

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-end justify-center shrink-0 select-none ${className}`}
    >
      <Image
        src={`/mascot/handy-${resolvedPose}.png`}
        alt={tr("Handy mascot", "Maskot Handy")}
        width={size}
        height={size}
        loading="eager"
        decoding="sync"
        unoptimized
        className="h-full w-full object-contain pointer-events-none"
      />
    </div>
  );
}

export function WaitingDots({ color = "#E63E32" }: { color?: string }) {
  const { tr } = useLanguage();
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={tr("Thinking", "Sedang berpikir")}
    >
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
