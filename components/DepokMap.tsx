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
}: {
  technicians: TechnicianDirectoryItem[];
  selectedTechId: string;
  onSelectTech: (tech: TechnicianDirectoryItem) => void;
  onRecenter?: () => void;
  userAreaLabel?: string;
}) {
  const selectedTech =
    technicians.find((t) => t.id === selectedTechId) || technicians[0];

  const badgeLabel = userAreaLabel.includes("You")
    ? userAreaLabel
    : `You · ${userAreaLabel.split(",")[0]}`;

  return (
    <div className="relative h-[236px] w-full overflow-hidden rounded-[20px] border border-[#EFE3DE] bg-[#F4EEE9] @3xl:h-[430px]">
      <svg
        viewBox="0 0 350 240"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full select-none"
        role="img"
        aria-label="Depok service area map"
      >
        <rect width="350" height="240" fill="#F4EEE9" />

        <rect x="10" y="10" width="54" height="40" rx="6" fill="#ECE3DC" />
        <rect x="8" y="100" width="40" height="30" rx="6" fill="#ECE3DC" />
        <rect x="150" y="110" width="50" height="36" rx="6" fill="#ECE3DC" />
        <rect x="250" y="100" width="34" height="46" rx="6" fill="#ECE3DC" />

        <path
          d="M116 96 Q155 82 212 96 Q230 132 210 166 Q162 174 122 156 Z"
          fill="#DCEFD6"
        />
        <ellipse cx="170" cy="134" rx="26" ry="14" fill="#CFE3F0" />

        <path
          d="M-10 72 Q160 66 360 74"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M233 -10 L236 250"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M60 74 Q92 154 118 250"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M-10 180 Q175 174 360 184"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <line
          x1="286"
          y1="-10"
          x2="310"
          y2="250"
          stroke="#E5DDD7"
          strokeWidth="3"
          strokeDasharray="6 6"
        />

        <text
          x="128"
          y="102"
          fontSize="9"
          fontWeight="600"
          fill="#4D7C46"
          letterSpacing="0.2"
        >
          Universitas Indonesia
        </text>
        <text
          x="20"
          y="159"
          fontSize="9"
          fontWeight="700"
          fill="#7A6A65"
          letterSpacing="0.8"
        >
          KUKUSAN
        </text>
        <text
          x="266"
          y="22"
          fontSize="9"
          fontWeight="700"
          fill="#7A6A65"
          letterSpacing="0.8"
        >
          PONDOK CINA
        </text>
        <text x="300" y="232" fontSize="8.5" fill="#9C8B85">
          © OSM
        </text>

        <g transform="translate(70, 140)">
          <circle r="26" fill="#E63E32" fillOpacity="0.12" />
          <circle r="9" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.65" />
          <rect
            x="-44"
            y="-32"
            width="88"
            height="20"
            rx="10"
            fill="#FFFFFF"
            stroke="#EFE3DE"
          />
          <text
            x="0"
            y="-19"
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill="#302421"
          >
            {badgeLabel.slice(0, 16)}
          </text>
        </g>

        {technicians.map((tech) => {
          const isSelected = tech.id === selectedTech?.id;
          const px = tech.map_pin.x;
          const py = tech.map_pin.y;
          return (
            <g
              key={tech.id}
              role="button"
              tabIndex={0}
              aria-label={`Select ${tech.name} (${tech.distance_km} km)`}
              transform={`translate(${px}, ${py})`}
              onClick={() => onSelectTech(tech)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectTech(tech);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              {isSelected ? (
                <>
                  <path
                    d="M0 0 C-10 -14 -14 -21 -14 -28 A14 14 0 1 1 14 -28 C14 -21 10 -14 0 0 Z"
                    fill="#E63E32"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="0" cy="-28" r="6" fill="#FFFFFF" />
                  <rect
                    x="18"
                    y="-40"
                    width="112"
                    height="22"
                    rx="11"
                    fill="#302421"
                  />
                  <text
                    x="26"
                    y="-25"
                    fontSize="10"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {tech.name} · {tech.distance_km} km
                  </text>
                </>
              ) : (
                <>
                  <path
                    d="M0 0 C-8 -11 -11 -16 -11 -22 A11 11 0 1 1 11 -22 C11 -16 8 -11 0 0 Z"
                    fill="#FFFFFF"
                    stroke="#EFE3DE"
                    strokeWidth="1.5"
                  />
                  <circle cx="0" cy="-22" r="4.5" fill="#E63E32" />
                </>
              )}
            </g>
          );
        })}
      </svg>

      <button
        type="button"
        onClick={onRecenter}
        aria-label="Recenter map"
        className="absolute bottom-3 right-3 flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] shadow-card hover:bg-[#FFF8F5]"
      >
        <Crosshair size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
