"use client";

import React from "react";
import Image from "next/image";

const PARADE_TOOLS = [
  { id: "pipe-wrench", src: "/assets/tools/pipe-wrench.png", alt: "Pipe wrench" },
  { id: "hammer", src: "/assets/tools/hammer.png", alt: "Hammer" },
  { id: "screwdriver", src: "/assets/tools/screwdriver.png", alt: "Screwdriver" },
  { id: "pliers", src: "/assets/tools/pliers.png", alt: "Pliers" },
  { id: "tape-measure", src: "/assets/tools/tape-measure.png", alt: "Tape measure" },
  { id: "bolt-nut", src: "/assets/tools/bolt-nut.png", alt: "Bolt and nut" },
];

export function ToolParadeLoader({
  size = "sm",
  label,
  sublabel,
  className = "",
}: {
  size?: "sm" | "md";
  label?: string;
  sublabel?: string;
  className?: string;
}) {
  const isSmall = size === "sm";
  const iconPx = isSmall ? 28 : 40;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center ${className}`}
    >
      <div
        aria-hidden="true"
        className={`relative mx-auto flex w-full items-center justify-center gap-2 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)] ${
          isSmall ? "h-10 max-w-[196px]" : "h-16 max-w-[260px]"
        }`}
      >
        {PARADE_TOOLS.map((tool, idx) => (
          <Image
            key={tool.id}
            src={tool.src}
            alt={tool.alt}
            width={iconPx}
            height={iconPx}
            loading="eager"
            decoding="sync"
            unoptimized
            style={{ "--idx": idx } as React.CSSProperties}
            className={`${
              isSmall ? "tm-tool-parade-item-sm h-7 w-7" : "tm-tool-parade-item h-10 w-10"
            } pointer-events-none absolute object-contain select-none`}
          />
        ))}
      </div>

      {label && (
        <div
          className={`font-display font-bold text-[var(--text-primary)] ${
            isSmall ? "mt-2 text-[13px]" : "mt-3 text-[15px] font-extrabold"
          }`}
        >
          {label}
        </div>
      )}

      {sublabel && (
        <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
          {sublabel}
        </p>
      )}
    </div>
  );
}
