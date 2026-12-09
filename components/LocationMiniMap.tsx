"use client";

import React from "react";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

const LocationMiniMapInner = dynamic(
  () => import("@/components/LocationMiniMapInner"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[var(--bg-subtle)]">
        <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          Loading map preview...
        </span>
      </div>
    ),
  }
);

export function LocationMiniMap({
  lat,
  lng,
  areaLabel,
  isLiveGps = false,
}: {
  lat: number;
  lng: number;
  areaLabel: string;
  isLiveGps?: boolean;
}) {
  return (
    <div className="relative isolate z-0 h-[144px] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
      <LocationMiniMapInner lat={lat} lng={lng} isLiveGps={isLiveGps} />
      <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-[400] flex items-center justify-between gap-2">
        <span className="inline-flex max-w-[75%] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white/95 px-2.5 py-1 text-[11.5px] font-bold text-[var(--text-primary)] backdrop-blur-xs">
          <MapPin
            size={12}
            strokeWidth={2}
            className={
              isLiveGps
                ? "shrink-0 text-[var(--success-fg)]"
                : "shrink-0 text-[var(--accent-primary)]"
            }
          />
          <span className="truncate">{areaLabel}</span>
        </span>
        {isLiveGps && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#15803D]/30 bg-[#F0FDF4]/95 px-2 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
            Live GPS
          </span>
        )}
      </div>
    </div>
  );
}
