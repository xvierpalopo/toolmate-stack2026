"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Loader2, MapPin, Move } from "lucide-react";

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
  interactive = false,
  isGeocoding = false,
  onPickCoords,
}: {
  lat: number;
  lng: number;
  areaLabel: string;
  isLiveGps?: boolean;
  interactive?: boolean;
  isGeocoding?: boolean;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
}) {
  return (
    <div
      className={`relative isolate z-0 w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] ${
        interactive ? "h-[188px]" : "h-[144px]"
      }`}
    >
      <LocationMiniMapInner
        lat={lat}
        lng={lng}
        isLiveGps={isLiveGps}
        interactive={interactive}
        onPickCoords={onPickCoords}
      />

      {interactive && (
        <div className="pointer-events-none absolute top-2.5 right-2.5 z-[400] flex items-center gap-1.5">
          {isGeocoding ? (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]/95 px-2 py-1 text-[10.5px] font-bold text-[var(--accent-primary)] backdrop-blur-xs">
              <Loader2 size={11} strokeWidth={2.2} className="animate-spin" />
              <span>Updating address...</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]/95 px-2 py-1 text-[10.5px] font-semibold text-[var(--text-secondary)] backdrop-blur-xs">
              <Move size={11} strokeWidth={2} />
              <span>Drag pin or tap map</span>
            </span>
          )}
        </div>
      )}

      <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-[400] flex items-center justify-between gap-2">
        <span className="inline-flex max-w-[75%] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/95 px-2.5 py-1 text-[11.5px] font-bold text-[var(--text-primary)] backdrop-blur-xs">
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
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)]/95 px-2 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
            Live GPS
          </span>
        )}
      </div>
    </div>
  );
}
