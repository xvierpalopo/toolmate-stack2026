"use client";

import React, { useState } from "react";
import { HandyMascot } from "@/components/HandyMascot";

interface CloudToolSpec {
  id: string;
  src: string;
  alt: string;
  angleDeg: number;
  radiusRatio: number;
  size: number;
  baseRot: number;
  bobY: number;
  bobRot: number;
  bobDur: string;
  bobDelay: string;
  opacity?: number;
  blurred?: boolean;
}

const FOREGROUND_TOOLS: readonly CloudToolSpec[] = [
  {
    id: "fg-pipe-wrench",
    src: "/assets/tools/pipe-wrench.png",
    alt: "Pipe wrench",
    angleDeg: 18,
    radiusRatio: 0.78,
    size: 50,
    baseRot: -14,
    bobY: 11,
    bobRot: 7,
    bobDur: "4.6s",
    bobDelay: "-0.4s",
  },
  {
    id: "fg-hammer",
    src: "/assets/tools/hammer.png",
    alt: "Hammer",
    angleDeg: 78,
    radiusRatio: 0.75,
    size: 48,
    baseRot: 16,
    bobY: 13,
    bobRot: -8,
    bobDur: "5.2s",
    bobDelay: "-1.7s",
  },
  {
    id: "fg-screwdriver",
    src: "/assets/tools/screwdriver.png",
    alt: "Screwdriver",
    angleDeg: 142,
    radiusRatio: 0.8,
    size: 46,
    baseRot: -22,
    bobY: 10,
    bobRot: 6,
    bobDur: "4.9s",
    bobDelay: "-2.8s",
  },
  {
    id: "fg-pliers",
    src: "/assets/tools/pliers.png",
    alt: "Pliers",
    angleDeg: 204,
    radiusRatio: 0.77,
    size: 50,
    baseRot: 12,
    bobY: 12,
    bobRot: -7,
    bobDur: "5.4s",
    bobDelay: "-0.9s",
  },
  {
    id: "fg-tape-measure",
    src: "/assets/tools/tape-measure.png",
    alt: "Tape measure",
    angleDeg: 266,
    radiusRatio: 0.74,
    size: 44,
    baseRot: -10,
    bobY: 9,
    bobRot: 8,
    bobDur: "4.4s",
    bobDelay: "-3.1s",
  },
  {
    id: "fg-bolt-nut",
    src: "/assets/tools/bolt-nut.png",
    alt: "Bolt and nut",
    angleDeg: 324,
    radiusRatio: 0.76,
    size: 42,
    baseRot: 20,
    bobY: 11,
    bobRot: -6,
    bobDur: "5.0s",
    bobDelay: "-2.0s",
  },
];

const MIDFAR_TOOLS: readonly CloudToolSpec[] = [
  {
    id: "bg-hammer-2",
    src: "/assets/tools/hammer.png",
    alt: "Hammer",
    angleDeg: 46,
    radiusRatio: 1.0,
    size: 32,
    baseRot: -24,
    bobY: 12,
    bobRot: 7,
    bobDur: "6.0s",
    bobDelay: "-1.1s",
    opacity: 0.74,
    blurred: true,
  },
  {
    id: "bg-bolt-2",
    src: "/assets/tools/bolt-nut.png",
    alt: "Bolt and nut",
    angleDeg: 104,
    radiusRatio: 0.96,
    size: 26,
    baseRot: 28,
    bobY: 9,
    bobRot: -8,
    bobDur: "5.6s",
    bobDelay: "-2.4s",
    opacity: 0.68,
    blurred: true,
  },
  {
    id: "bg-wrench-2",
    src: "/assets/tools/pipe-wrench.png",
    alt: "Pipe wrench",
    angleDeg: 162,
    radiusRatio: 1.02,
    size: 34,
    baseRot: 18,
    bobY: 14,
    bobRot: 6,
    bobDur: "6.4s",
    bobDelay: "-0.7s",
    opacity: 0.76,
    blurred: true,
  },
  {
    id: "bg-tape-2",
    src: "/assets/tools/tape-measure.png",
    alt: "Tape measure",
    angleDeg: 218,
    radiusRatio: 0.98,
    size: 30,
    baseRot: -16,
    bobY: 10,
    bobRot: -7,
    bobDur: "5.8s",
    bobDelay: "-3.6s",
    opacity: 0.72,
    blurred: true,
  },
  {
    id: "bg-screwdriver-2",
    src: "/assets/tools/screwdriver.png",
    alt: "Screwdriver",
    angleDeg: 274,
    radiusRatio: 1.0,
    size: 28,
    baseRot: 24,
    bobY: 13,
    bobRot: 8,
    bobDur: "6.2s",
    bobDelay: "-1.9s",
    opacity: 0.7,
    blurred: true,
  },
  {
    id: "bg-pliers-2",
    src: "/assets/tools/pliers.png",
    alt: "Pliers",
    angleDeg: 326,
    radiusRatio: 0.97,
    size: 32,
    baseRot: -20,
    bobY: 11,
    bobRot: -6,
    bobDur: "5.7s",
    bobDelay: "-4.1s",
    opacity: 0.78,
    blurred: false,
  },
  {
    id: "bg-bolt-3",
    src: "/assets/tools/bolt-nut.png",
    alt: "Bolt and nut",
    angleDeg: 356,
    radiusRatio: 0.92,
    size: 24,
    baseRot: 14,
    bobY: 8,
    bobRot: 7,
    bobDur: "5.3s",
    bobDelay: "-2.9s",
    opacity: 0.66,
    blurred: true,
  },
];

const MICRO_ACCENTS = [
  { id: "acc-1", kind: "dot", x: -116, y: -96, size: 6, opacity: 0.55 },
  { id: "acc-2", kind: "plus", x: 124, y: -82, size: 10, opacity: 0.45 },
  { id: "acc-3", kind: "spark", x: 132, y: 42, size: 8, opacity: 0.5 },
  { id: "acc-4", kind: "dot", x: -124, y: 58, size: 5, opacity: 0.45 },
  { id: "acc-5", kind: "plus", x: -58, y: -124, size: 9, opacity: 0.4 },
  { id: "acc-6", kind: "spark", x: 64, y: 114, size: 7, opacity: 0.45 },
] as const;

interface HandyOrbitHeroProps {
  variant?: "onboarding" | "login";
  pose?: "happy" | "idle";
}

export function HandyOrbitHero({
  variant = "onboarding",
  pose = "happy",
}: HandyOrbitHeroProps) {
  const [tapCount, setTapCount] = useState(0);
  const isLogin = variant === "login";
  const stageH = isLogin ? 248 : 316;
  const maxW = isLogin ? 328 : 364;
  const baseRadius = isLogin ? 104 : 134;
  const handySize = isLogin ? 142 : 184;
  const toolScale = isLogin ? 0.78 : 1;
  const accentScale = isLogin ? 0.78 : 1;

  function renderToolLayer(
    tools: readonly CloudToolSpec[],
    ringClass: string,
    counterClass: string,
    zClass: string
  ) {
    return (
      <div className={`${ringClass} pointer-events-none absolute inset-0 ${zClass}`}>
        {tools.map((tool) => {
          const rad = (tool.angleDeg * Math.PI) / 180;
          const r = baseRadius * tool.radiusRatio;
          const x = Math.round(Math.cos(rad) * r);
          const y = Math.round(Math.sin(rad) * r * 0.86);
          const sz = Math.round(tool.size * toolScale);
          return (
            <div
              key={tool.id}
              style={{
                left: "50%",
                top: "50%",
                width: sz,
                height: sz,
                opacity: tool.opacity ?? 1,
                transform: `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0)`,
              }}
              className="absolute"
            >
              <div className={`${counterClass} h-full w-full`}>
                <div
                  style={
                    {
                      "--bob-y": `${tool.bobY}px`,
                      "--bob-rot": `${tool.bobRot}deg`,
                      "--base-rot": `${tool.baseRot}deg`,
                      "--bob-dur": tool.bobDur,
                      "--bob-delay": tool.bobDelay,
                    } as React.CSSProperties
                  }
                  className="tm-cloud-bob flex h-full w-full items-center justify-center"
                >
                  <img
                    src={tool.src}
                    alt={tool.alt}
                    width={sz}
                    height={sz}
                    loading="eager"
                    decoding="sync"
                    className={`h-full w-full object-contain ${
                      tool.blurred
                        ? "blur-[0.6px] drop-shadow-[0_4px_8px_rgba(48,36,33,0.14)]"
                        : "drop-shadow-[0_8px_14px_rgba(48,36,33,0.22)]"
                    }`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      data-testid={`handy-orbit-hero-${variant}`}
      style={{ height: stageH, maxWidth: maxW }}
      className="relative mx-auto flex w-full shrink-0 items-center justify-center overflow-hidden select-none"
    >
      {/* Soft radial atmospheric glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full ${
          isLogin
            ? "h-[210px] w-[210px] bg-[radial-gradient(circle,rgba(242,84,72,0.24)_0%,rgba(242,84,72,0.06)_50%,transparent_72%)]"
            : "tm-handy-backdrop-glow h-[268px] w-[268px]"
        }`}
      />

      {/* Two subtle intersecting tilted elliptical rings */}
      <div
        aria-hidden="true"
        style={{
          width: Math.round(baseRadius * 2.1),
          height: Math.round(baseRadius * 1.16),
          transform: "rotate(-18deg)",
        }}
        className={`pointer-events-none absolute rounded-full border ${
          isLogin
            ? "border-white/12"
            : "border-[var(--accent-primary)]/16"
        }`}
      />
      <div
        aria-hidden="true"
        style={{
          width: Math.round(baseRadius * 2.02),
          height: Math.round(baseRadius * 1.08),
          transform: "rotate(22deg)",
        }}
        className={`pointer-events-none absolute rounded-full border ${
          isLogin
            ? "border-white/10"
            : "border-[var(--border-strong)]/45"
        }`}
      />

      {/* Subtle micro accents (dots, sparks, thin plus marks) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1]">
        {MICRO_ACCENTS.map((acc) => {
          const ax = Math.round(acc.x * accentScale);
          const ay = Math.round(acc.y * accentScale);
          const colorCls = isLogin
            ? "text-white/55 bg-white/45"
            : "text-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/45";
          return (
            <span
              key={acc.id}
              style={{
                left: "50%",
                top: "50%",
                opacity: acc.opacity,
                transform: `translate(-50%, -50%) translate3d(${ax}px, ${ay}px, 0)`,
              }}
              className="absolute flex items-center justify-center"
            >
              {acc.kind === "dot" ? (
                <span
                  style={{ width: acc.size, height: acc.size }}
                  className={`block rounded-full ${colorCls}`}
                />
              ) : acc.kind === "plus" ? (
                <span
                  style={{ fontSize: acc.size + 2, lineHeight: 1 }}
                  className={`font-display font-bold ${
                    isLogin ? "text-white/45" : "text-[var(--accent-primary)]/45"
                  }`}
                >
                  +
                </span>
              ) : (
                <span
                  style={{ width: acc.size, height: acc.size }}
                  className={`block rotate-45 rounded-[2px] ${
                    isLogin ? "bg-[#F59E0B]/55" : "bg-[#F59E0B]/60"
                  }`}
                />
              )}
            </span>
          );
        })}
      </div>

      {/* Mid / Far counter-orbiting 3D tool cloud (depth of field) */}
      {renderToolLayer(
        MIDFAR_TOOLS,
        "tm-orbit-bg-ring",
        "tm-orbit-bg-item",
        "z-[2]"
      )}

      {/* Foreground sharp 3D tool cloud */}
      {renderToolLayer(
        FOREGROUND_TOOLS,
        "tm-orbit-fg-ring",
        "tm-orbit-fg-item",
        "z-[15]"
      )}

      {/* Synchronized elliptical floor shadow beneath Handy */}
      <div
        aria-hidden="true"
        style={{
          width: Math.round(handySize * 0.62),
          height: Math.round(handySize * 0.13),
          transform: `translateY(${Math.round(handySize * 0.46)}px)`,
        }}
        className="pointer-events-none absolute z-[8] flex items-center justify-center"
      >
        <span
          className={`tm-handy-shadow block h-full w-full rounded-full ${
            isLogin ? "bg-black/40" : "bg-[#302421]/20"
          } blur-[6px]`}
        />
      </div>

      {/* Large centered floating Handy mascot with tap micro-bounce */}
      <button
        type="button"
        aria-label="Handy mascot"
        onClick={() => setTapCount((c) => c + 1)}
        style={{ width: handySize, height: handySize }}
        className="tm-handy-hover relative z-10 flex cursor-pointer items-center justify-center border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
      >
        <span
          key={tapCount}
          className={
            tapCount > 0
              ? "tm-handy-tap-bounce flex h-full w-full items-center justify-center"
              : "flex h-full w-full items-center justify-center"
          }
        >
          <HandyMascot
            pose={pose}
            size={handySize}
            className="h-full w-full drop-shadow-[0_16px_28px_rgba(48,36,33,0.24)]"
          />
        </span>
      </button>
    </div>
  );
}
