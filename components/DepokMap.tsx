"use client";

import React from "react";
import { Crosshair } from "lucide-react";
import type { TechnicianDirectoryItem } from "@/lib/demoFallback";

export function DepokMap({
  technicians,
  selectedTechId,
  onSelectTech,
  onRecenter,
  userAreaLabel = "You · Rani",
  compact = false,
}: {
  technicians: TechnicianDirectoryItem[];
  selectedTechId: string;
  onSelectTech?: (tech: TechnicianDirectoryItem) => void;
  onRecenter?: () => void;
  userAreaLabel?: string;
  compact?: boolean;
}) {
  const selectedTech =
    technicians.find((t) => t.id === selectedTechId) || technicians[0];

  const badgeLabel = userAreaLabel.includes("You")
    ? userAreaLabel
    : `You · ${userAreaLabel.split(",")[0]}`;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#EAE6E3] ${
        compact ? "h-[192px] @3xl:h-[240px]" : "h-[224px] @3xl:h-[420px]"
      }`}
    >
      <img
        src="/demo/map-depok.png"
        alt="Depok service area map"
        className="h-full w-full object-cover select-none"
      />
      {/* 12% subtle light overlay so route & pins stay high-contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-white/12"
      />

      {/* Interactive SVG route & pin overlay */}
      <svg
        viewBox="0 0 350 240"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full select-none"
        role="img"
        aria-label="Depok technician route overlay"
      >
        {/* Route line between user in Kukusan and selected technician */}
        {selectedTech && (
          <path
            d={`M 80 132 Q ${(80 + selectedTech.map_pin.x) / 2} ${Math.min(132, selectedTech.map_pin.y) - 22} ${selectedTech.map_pin.x} ${selectedTech.map_pin.y}`}
            fill="none"
            stroke="#E63E32"
            strokeWidth="2.5"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
        )}

        {/* User marker centered over Kukusan area */}
        <g transform="translate(80, 132)">
          <circle r="18" fill="#2563EB" fillOpacity="0.16" />
          <circle r="7" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2" />
          <rect
            x="-46"
            y="-30"
            width="92"
            height="20"
            rx="6"
            fill="#FFFFFF"
            stroke="#E6E1DE"
            strokeWidth="1"
          />
          <text
            x="0"
            y="-16.5"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#302421"
          >
            {badgeLabel.slice(0, 16)}
          </text>
        </g>

        {/* Technician pins */}
        {technicians.map((tech) => {
          const isSelected = tech.id === selectedTech?.id;
          const px = tech.map_pin.x;
          const py = tech.map_pin.y;
          const interactive = Boolean(onSelectTech);
          return (
            <g
              key={tech.id}
              role={interactive ? "button" : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={`Select ${tech.name} (${tech.distance_km} km)`}
              transform={`translate(${px}, ${py})`}
              onClick={() => onSelectTech?.(tech)}
              onKeyDown={(e) => {
                if (interactive && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelectTech?.(tech);
                }
              }}
              className={interactive ? "cursor-pointer focus:outline-none" : ""}
            >
              {isSelected ? (
                <>
                  <path
                    d="M0 0 C-9 -12 -12 -18 -12 -24 A12 12 0 1 1 12 -24 C12 -18 9 -12 0 0 Z"
                    fill="#E63E32"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="0" cy="-24" r="4.5" fill="#FFFFFF" />
                  <rect
                    x="14"
                    y="-34"
                    width="110"
                    height="20"
                    rx="6"
                    fill="#302421"
                  />
                  <text
                    x="22"
                    y="-20.5"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {tech.name} · {tech.distance_km} km
                  </text>
                </>
              ) : (
                <>
                  <path
                    d="M0 0 C-7 -10 -10 -14 -10 -19 A10 10 0 1 1 10 -19 C10 -14 7 -10 0 0 Z"
                    fill="#FFFFFF"
                    stroke="#302421"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="0" cy="-19" r="3.5" fill="#E63E32" />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Google Attribution */}
      <span className="pointer-events-none absolute bottom-1.5 left-2 rounded bg-white/85 px-1.5 py-0.5 text-[10px] font-medium text-[#6B625E]">
        Map data © Google
      </span>

      {onRecenter && (
        <button
          type="button"
          onClick={onRecenter}
          aria-label="Recenter map"
          className="absolute bottom-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <Crosshair size={16} strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
