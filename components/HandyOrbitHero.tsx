"use client";

import React from "react";
import { HandyMascot } from "@/components/HandyMascot";

interface OrbitToolSpec {
  id: string;
  src: string;
  alt: string;
  angleDeg: number;
  size: number;
}

const ORBIT_TOOLS: OrbitToolSpec[] = [
  {
    id: "pipe-wrench",
    src: "/assets/tools/pipe-wrench.png",
    alt: "Pipe wrench",
    angleDeg: 0,
    size: 40,
  },
  {
    id: "hammer",
    src: "/assets/tools/hammer.png",
    alt: "Hammer",
    angleDeg: 60,
    size: 38,
  },
  {
    id: "screwdriver",
    src: "/assets/tools/screwdriver.png",
    alt: "Screwdriver",
    angleDeg: 120,
    size: 36,
  },
  {
    id: "pliers",
    src: "/assets/tools/pliers.png",
    alt: "Pliers",
    angleDeg: 180,
    size: 38,
  },
  {
    id: "tape-measure",
    src: "/assets/tools/tape-measure.png",
    alt: "Tape measure",
    angleDeg: 240,
    size: 34,
  },
  {
    id: "bolt-nut",
    src: "/assets/tools/bolt-nut.png",
    alt: "Bolt and nut",
    angleDeg: 300,
    size: 30,
  },
];

interface HandyOrbitHeroProps {
  variant?: "onboarding" | "login";
  pose?: "happy" | "idle";
}

export function HandyOrbitHero({
  variant = "onboarding",
  pose = "happy",
}: HandyOrbitHeroProps) {
  const isLogin = variant === "login";
  const stageSize = isLogin ? 216 : 296;
  const radius = isLogin ? 86 : 118;
  const handySize = isLogin ? 112 : 156;
  const toolScale = isLogin ? 0.78 : 1;

  return (
    <div
      data-testid={`handy-orbit-hero-${variant}`}
      aria-hidden="true"
      style={{ width: stageSize, height: stageSize }}
      className="relative mx-auto flex shrink-0 items-center justify-center select-none"
    >
      {/* Subtle circular orbit track */}
      <div
        style={{ width: radius * 2, height: radius * 2 }}
        className={`pointer-events-none absolute rounded-full border border-dashed ${
          isLogin
            ? "border-white/15"
            : "border-[var(--border-subtle)] opacity-80"
        }`}
      />

      {/* Slowly orbiting 3D tool ring */}
      <div className="tm-onboarding-orbit-ring pointer-events-none absolute inset-0">
        {ORBIT_TOOLS.map((tool) => {
          const rad = (tool.angleDeg * Math.PI) / 180;
          const x = Math.round(Math.cos(rad) * radius);
          const y = Math.round(Math.sin(rad) * radius);
          const sz = Math.round(tool.size * toolScale);
          return (
            <div
              key={tool.id}
              style={{
                left: "50%",
                top: "50%",
                width: sz,
                height: sz,
                transform: `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0)`,
              }}
              className="absolute"
            >
              <div className="tm-onboarding-orbit-item flex h-full w-full items-center justify-center">
                <img
                  src={tool.src}
                  alt={tool.alt}
                  width={sz}
                  height={sz}
                  loading="eager"
                  decoding="sync"
                  className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(48,36,33,0.18)]"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Large centered floating Handy mascot */}
      <div
        style={{ width: handySize, height: handySize }}
        className="tm-handy-float relative z-10 flex items-center justify-center"
      >
        <HandyMascot
          pose={pose}
          size={handySize}
          className="h-full w-full drop-shadow-[0_14px_26px_rgba(48,36,33,0.2)]"
        />
      </div>
    </div>
  );
}
