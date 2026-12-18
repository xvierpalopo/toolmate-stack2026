"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useLanguage } from "@/components/LanguageProvider";
import type { TechnicianDirectoryItem } from "@/lib/demoFallback";

function MapLoadingFallback() {
  const { tr } = useLanguage();
  return (
    <div className="flex h-full w-full items-center justify-center bg-[var(--bg-canvas)]">
      <span className="text-[12px] font-medium text-[var(--text-secondary)]">
        {tr("Loading map...", "Memuat peta...")}
      </span>
    </div>
  );
}

const InteractiveLeafletMap = dynamic(
  () => import("@/components/InteractiveLeafletMap"),
  {
    ssr: false,
    loading: () => <MapLoadingFallback />,
  }
);

export function DepokMap({
  technicians,
  selectedTechId,
  onSelectTech,
  onRecenter,
  onArrived,
  userLat,
  userLng,
  userAreaLabel = "You · Rani",
  compact = false,
  hideOtherPins = false,
  animateTechnicianAlongRoute = false,
  approximatePins = false,
  isLoading = false,
}: {
  technicians: TechnicianDirectoryItem[];
  selectedTechId: string;
  onSelectTech?: (tech: TechnicianDirectoryItem) => void;
  onRecenter?: () => void;
  onArrived?: () => void;
  userLat?: number;
  userLng?: number;
  userAreaLabel?: string;
  compact?: boolean;
  hideOtherPins?: boolean;
  animateTechnicianAlongRoute?: boolean;
  approximatePins?: boolean;
  isLoading?: boolean;
}) {
  return (
    <div
      className={`relative isolate z-0 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] ${
        compact ? "h-[192px]" : "h-[224px]"
      }`}
    >
      <InteractiveLeafletMap
        technicians={technicians}
        selectedTechId={selectedTechId}
        onSelectTech={onSelectTech}
        onRecenter={onRecenter}
        onArrived={onArrived}
        userLat={userLat}
        userLng={userLng}
        userAreaLabel={userAreaLabel}
        compact={compact}
        hideOtherPins={hideOtherPins}
        animateTechnicianAlongRoute={animateTechnicianAlongRoute}
        approximatePins={approximatePins}
        isLoading={isLoading}
      />
    </div>
  );
}
