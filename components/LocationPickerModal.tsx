"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  LocateFixed,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { LocationMiniMap } from "@/components/LocationMiniMap";
import {
  DEPOK_SERVICE_AREAS,
  isAddressFarFromGps,
} from "@/components/depokAreaGuard";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  DEPOK_PILOT_CENTER,
  DEPOK_PILOT_LOCATION,
  isOutsideDepokPilotCoords,
} from "@/lib/geo";

export function LocationPickerModal() {
  const {
    locationModalOpen,
    setLocationModalOpen,
    userLocation,
    setUserLocation,
    liveGpsActive,
    liveGpsLoading,
    liveGpsError,
    setPrivacyHideAddress,
    startLiveGps,
  } = useDemoApp();

  if (!locationModalOpen) return null;

  return (
    <LocationPickerModalInner
      liveLocation={userLocation}
      liveGpsActive={liveGpsActive}
      liveGpsLoading={liveGpsLoading}
      liveGpsError={liveGpsError}
      onStartLiveGps={startLiveGps}
      onClose={() => setLocationModalOpen(false)}
      onSave={(nextLoc) => {
        setPrivacyHideAddress(true);
        setUserLocation(nextLoc);
        setLocationModalOpen(false);
      }}
    />
  );
}

function LocationPickerModalInner({
  liveLocation,
  liveGpsActive,
  liveGpsLoading,
  liveGpsError,
  onStartLiveGps,
  onClose,
  onSave,
}: {
  liveLocation: {
    area: string;
    address: string;
    coords?: { lat: number; lng: number };
  };
  liveGpsActive: boolean;
  liveGpsLoading: boolean;
  liveGpsError: string | null;
  onStartLiveGps: () => void;
  onClose: () => void;
  onSave: (loc: {
    area: string;
    address: string;
    coords?: { lat: number; lng: number };
  }) => void;
}) {
  const matchedPreset = DEPOK_SERVICE_AREAS.find(
    (p) => p.area === liveLocation.area
  );
  const [manualEdited, setManualEdited] = useState(false);
  const [selectedArea, setSelectedArea] = useState(liveLocation.area);
  const [streetAddress, setStreetAddress] = useState(liveLocation.address);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    liveLocation.coords ?? matchedPreset?.coords ?? DEPOK_PILOT_CENTER
  );
  const [showDepokFallback, setShowDepokFallback] = useState(false);

  const activeArea =
    liveGpsActive && !manualEdited ? liveLocation.area : selectedArea;
  const activeAddress =
    liveGpsActive && !manualEdited ? liveLocation.address : streetAddress;
  const activeCoords =
    liveGpsActive && !manualEdited && liveLocation.coords
      ? liveLocation.coords
      : coords;

  const outsideDepok = isOutsideDepokPilotCoords(activeCoords);
  const showDepokChips = outsideDepok || showDepokFallback;

  const showDistanceMismatch = isAddressFarFromGps({
    gpsActive: liveGpsActive,
    gpsCoords: activeCoords,
    gpsAreaLabel: liveLocation.area,
    typedAddress: activeAddress,
  });

  const isDirty =
    activeArea.trim() !== liveLocation.area.trim() ||
    activeAddress.trim() !== liveLocation.address.trim();

  return (
    <FloatingBottomSheet
      open
      onClose={onClose}
      title="Service Location"
      subtitle="Synced across nearby technician search & dispatch"
      ariaLabel="Choose Service Location"
      hasUnsavedChanges={isDirty}
      footer={({ requestClose }) => (
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={requestClose}
            className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isDirty) {
                onClose();
                return;
              }
              const fallbackPreset =
                DEPOK_SERVICE_AREAS.find((p) => p.area === activeArea) ??
                DEPOK_SERVICE_AREAS[0];
              onSave({
                area: activeArea || DEPOK_PILOT_LOCATION.area,
                address: activeAddress.trim() || DEPOK_PILOT_LOCATION.address,
                coords: activeCoords ?? fallbackPreset.coords,
              });
            }}
            className="h-12 flex-[1.6] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
          >
            {!isDirty ? "Done" : "Save Location"}
          </button>
        </div>
      )}
    >
      <div className="space-y-4">
        {/* 1. Live GPS Status + Refresh GPS */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LocateFixed
                size={15}
                strokeWidth={1.75}
                className={
                  liveGpsActive
                    ? "text-[var(--success-fg)]"
                    : "text-[var(--accent-primary)]"
                }
              />
              <span className="font-display text-[13px] font-bold text-[var(--text-primary)]">
                Live GPS Location
              </span>
            </div>
            <span className="inline-flex items-center rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--success-fg)]">
              {liveGpsActive ? "Live GPS" : activeArea}
            </span>
          </div>

          <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)]">
            <ShieldCheck
              size={12}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--success-fg)]"
            />
            <span>
              Used only while the app is open to calculate nearby technician
              distance.
            </span>
          </p>

          <button
            type="button"
            onClick={() => {
              setManualEdited(false);
              onStartLiveGps();
            }}
            disabled={liveGpsLoading}
            className="tm-tactile mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] font-display text-[13px] font-bold text-[var(--accent-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-70"
          >
            <RefreshCw
              size={14}
              strokeWidth={2}
              className={liveGpsLoading ? "animate-spin shrink-0" : "shrink-0"}
            />
            <span>{liveGpsLoading ? "Refreshing GPS..." : "Refresh GPS"}</span>
          </button>

          {liveGpsError && (
            <p className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
              {liveGpsError}
            </p>
          )}
        </div>

        {/* 2. Smart Depok Service Areas (Auto-shown only outside Depok, or on demand for demo) */}
        {showDepokChips ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-primary)]">
                Depok Service Areas
              </span>
              {!outsideDepok && (
                <button
                  type="button"
                  onClick={() => setShowDepokFallback(false)}
                  className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Hide
                </button>
              )}
            </div>
            <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
              {outsideDepok
                ? "You appear to be outside Depok. Pick a Depok area for pilot technician matching."
                : "Demo outside Depok? Pick a Depok pilot area below."}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEPOK_SERVICE_AREAS.map((preset) => {
                const active = activeArea === preset.area;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setManualEdited(true);
                      setSelectedArea(preset.area);
                      setStreetAddress(preset.address);
                      setCoords(preset.coords);
                    }}
                    className={`tm-tab-morph active:scale-[0.97] inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-center text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
                      active
                        ? "border-[1.5px] border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {active && (
                      <Check
                        size={12}
                        strokeWidth={1.65}
                        className="shrink-0"
                      />
                    )}
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between px-0.5 text-left">
            <span className="text-[11.5px] text-[var(--text-secondary)]">
              Service area: <strong className="font-semibold text-[var(--text-primary)]">{activeArea}</strong>
            </span>
            <button
              type="button"
              onClick={() => setShowDepokFallback(true)}
              className="text-[11.5px] font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
            >
              Demo outside Depok? Pick area
            </button>
          </div>
        )}

        {/* 3. Live Mini-Map Preview */}
        <LocationMiniMap
          lat={activeCoords.lat}
          lng={activeCoords.lng}
          areaLabel={activeArea}
          isLiveGps={liveGpsActive && !manualEdited}
        />

        {/* 4. Editable Street Address Detail + Distance Mismatch Warning */}
        <div className="text-left">
          <label className="block">
            <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
              <MapPin
                size={13}
                strokeWidth={1.65}
                className="shrink-0 text-[var(--accent-primary)]"
              />
              Street Address Detail
            </span>
            <input
              type="text"
              value={activeAddress}
              onChange={(e) => {
                setManualEdited(true);
                setStreetAddress(e.target.value);
              }}
              placeholder="Enter street address..."
              className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
            />
          </label>

          {showDistanceMismatch && (
            <div
              role="alert"
              className="mt-2 flex items-start gap-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] px-3 py-2 text-[12px] font-medium leading-snug text-[var(--warning-fg)]"
            >
              <AlertTriangle
                size={15}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
              />
              <span>
                Your typed address seems far from your GPS pin. Double-check so
                your technician arrives at the right place.
              </span>
            </div>
          )}
        </div>

        {/* 5. Static UU PDP Address Privacy Trust Card (Always Active) */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-3 text-left">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--success-fg)]">
            <Lock size={14} strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                Address Privacy Protected
              </span>
              <span className="rounded-md bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
                Always On · UU PDP
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
              Your exact street stays hidden until a verified technician accepts
              your order.
            </p>
          </div>
        </div>
      </div>
    </FloatingBottomSheet>
  );
}
