"use client";

import React, { useEffect, useState } from "react";
import { Check, LocateFixed, Lock, MapPin, ShieldCheck, X } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { DEPOK_PILOT_CENTER, DEPOK_PILOT_LOCATION } from "@/lib/geo";

interface LocationPreset {
  area: string;
  address: string;
  coords: { lat: number; lng: number };
}

const DEPOK_PRESETS: LocationPreset[] = [
  {
    area: "Kukusan, Depok",
    address: "Jl. Kukusan Raya No. 18, Beji, Depok",
    coords: { lat: -6.3645, lng: 106.824 },
  },
  {
    area: "Margonda Raya, Depok",
    address: "Jl. Margonda Raya No. 214, Kemiri Muka, Depok",
    coords: { lat: -6.3698, lng: 106.8336 },
  },
  {
    area: "Pondok Cina, Depok",
    address: "Jl. Pondok Cina No. 9, Beji, Depok",
    coords: { lat: -6.3728, lng: 106.8322 },
  },
  {
    area: "Beji, Depok",
    address: "Jl. Nusantara Raya No. 42, Beji, Depok",
    coords: { lat: -6.3742, lng: 106.8145 },
  },
  {
    area: "UI Campus Area, Depok",
    address: "Jl. Prof. DR. Miriam Budiardjo, Kukusan, Depok",
    coords: { lat: -6.3627, lng: 106.8272 },
  },
];

export function LocationPickerModal() {
  const {
    locationModalOpen,
    setLocationModalOpen,
    userLocation,
    setUserLocation,
    liveGpsActive,
    liveGpsLoading,
    liveGpsError,
    privacyHideAddress,
    setPrivacyHideAddress,
    startLiveGps,
    stopLiveGps,
  } = useDemoApp();

  if (!locationModalOpen) return null;

  return (
    <LocationPickerModalInner
      liveLocation={userLocation}
      liveGpsActive={liveGpsActive}
      liveGpsLoading={liveGpsLoading}
      liveGpsError={liveGpsError}
      privacyHideAddress={privacyHideAddress}
      onTogglePrivacyHideAddress={() =>
        setPrivacyHideAddress(!privacyHideAddress)
      }
      onStartLiveGps={startLiveGps}
      onStopLiveGps={stopLiveGps}
      onClose={() => setLocationModalOpen(false)}
      onSave={(nextLoc) => {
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
  privacyHideAddress,
  onTogglePrivacyHideAddress,
  onStartLiveGps,
  onStopLiveGps,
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
  privacyHideAddress: boolean;
  onTogglePrivacyHideAddress: () => void;
  onStartLiveGps: () => void;
  onStopLiveGps: (switchToDepokPilot?: boolean) => void;
  onClose: () => void;
  onSave: (loc: {
    area: string;
    address: string;
    coords?: { lat: number; lng: number };
  }) => void;
}) {
  const matchedPreset = DEPOK_PRESETS.find((p) => p.area === liveLocation.area);
  const [manualEdited, setManualEdited] = useState(false);
  const [selectedArea, setSelectedArea] = useState(liveLocation.area);
  const [streetAddress, setStreetAddress] = useState(liveLocation.address);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    liveLocation.coords ?? matchedPreset?.coords ?? DEPOK_PILOT_CENTER
  );

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const activeArea =
    liveGpsActive && !manualEdited ? liveLocation.area : selectedArea;
  const activeAddress =
    liveGpsActive && !manualEdited ? liveLocation.address : streetAddress;
  const activeCoords =
    liveGpsActive && !manualEdited
      ? liveLocation.coords ?? coords
      : coords;

  return (
    <div
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] flex w-full max-w-[430px] items-end justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Service Location"
    >
      <button
        type="button"
        aria-label="Close location modal"
        onClick={onClose}
        className="tm-plasma-scrim-in absolute inset-0 z-[65] cursor-default bg-[#302421]/45"
      />

      <div className="tm-plasma-sheet-in relative z-[70] flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-[28px] border border-[#E6E1DE] bg-white">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />

        <div className="flex shrink-0 items-center justify-between border-b border-[#EFECE9] px-5 pt-4 pb-3">
          <div className="text-left">
            <h2 className="font-display text-[17.5px] font-extrabold text-[#302421]">
              Service Location
            </h2>
            <p className="text-[12px] text-[#6B625E]">
              Synced across nearby technician search &amp; dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
          <div className="rounded-xl border border-[#E6E1DE] bg-[#FAF8F7] p-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LocateFixed
                  size={15}
                  strokeWidth={1.75}
                  className={liveGpsActive ? "text-[#15803D]" : "text-[#E63E32]"}
                />
                <span className="font-display text-[13px] font-bold text-[#302421]">
                  Live GPS Tracking
                </span>
              </div>
              {liveGpsActive && (
                <span className="inline-flex items-center rounded-md border border-[#15803D] bg-[#F0FDF4] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                  Live GPS
                </span>
              )}
            </div>

            <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[#6B625E]">
              <ShieldCheck size={12} strokeWidth={1.75} className="shrink-0 text-[#15803D]" />
              <span>
                Used only while app is open to calculate nearby technician distance.
              </span>
            </p>

            {liveGpsActive ? (
              <button
                type="button"
                onClick={() => {
                  onStopLiveGps(true);
                  setManualEdited(false);
                  setSelectedArea(DEPOK_PILOT_LOCATION.area);
                  setStreetAddress(DEPOK_PILOT_LOCATION.address);
                  setCoords(DEPOK_PILOT_LOCATION.coords);
                }}
                className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#302421] bg-white font-display text-[12.5px] font-bold text-[#302421] transition-colors hover:bg-[#F6F6F6] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span>Turn Off Live GPS (Switch to Depok Pilot)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setManualEdited(false);
                  onStartLiveGps();
                }}
                disabled={liveGpsLoading}
                className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E6E1DE] bg-white font-display text-[13px] font-bold text-[#302421] transition-colors hover:bg-[#F6F6F6] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-70"
              >
                <LocateFixed
                  size={15}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#E63E32]"
                />
                <span>
                  {liveGpsLoading
                    ? "Detecting GPS..."
                    : "Track My Live Location (GPS)"}
                </span>
              </button>
            )}

            {liveGpsActive && (
              <p className="mt-2 rounded-lg bg-[#F0FDF4] px-2.5 py-1.5 text-[11.5px] font-medium text-[#15803D]">
                Live location synced: {liveLocation.area} (
                {activeCoords.lat.toFixed(4)}, {activeCoords.lng.toFixed(4)})
              </p>
            )}

            {liveGpsError && (
              <p className="mt-2 rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#6B625E]">
                {liveGpsError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E1DE] bg-white px-3.5 py-3 text-left">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F6F6F6] text-[#302421]">
                <Lock size={14} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[#302421]">
                  Address Privacy
                </div>
                <p className="text-[11.5px] text-[#6B625E]">
                  Hide exact address until technician accepts
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={privacyHideAddress}
              aria-label="Hide exact address until technician accepts"
              onClick={onTogglePrivacyHideAddress}
              className={`relative flex h-6 w-10 shrink-0 items-center rounded-lg p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                privacyHideAddress ? "bg-[#15803D]" : "bg-[#D6CFCB]"
              }`}
            >
              <span
                className={`h-5 w-4 rounded-md bg-white transition-transform ${
                  privacyHideAddress ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div>
            <span className="block text-left text-[12px] font-bold text-[#302421]">
              Depok Pilot Service Areas
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEPOK_PRESETS.map((preset) => {
                const active = !liveGpsActive && activeArea === preset.area;
                return (
                  <button
                    key={preset.area}
                    type="button"
                    onClick={() => {
                      if (liveGpsActive) {
                        onStopLiveGps(false);
                      }
                      setManualEdited(true);
                      setSelectedArea(preset.area);
                      setStreetAddress(preset.address);
                      setCoords(preset.coords);
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-center text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                      active
                        ? "border-[1.5px] border-[#E63E32] bg-[#FEECEB] text-[#E63E32]"
                        : "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:bg-[#FAF8F7]"
                    }`}
                  >
                    {active && (
                      <Check
                        size={12}
                        strokeWidth={1.65}
                        className="shrink-0"
                      />
                    )}
                    <span>{preset.area}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-left">
            <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#302421]">
              <MapPin
                size={13}
                strokeWidth={1.65}
                className="shrink-0 text-[#E63E32]"
              />
              Street Address Detail
            </span>
            <input
              type="text"
              value={activeAddress}
              onChange={(e) => {
                if (liveGpsActive) {
                  onStopLiveGps(false);
                }
                setManualEdited(true);
                setStreetAddress(e.target.value);
              }}
              placeholder="Enter street address..."
              className="mt-1.5 h-11 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[13px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
            />
          </label>
        </div>

        <div className="flex shrink-0 gap-2.5 border-t border-[#EFECE9] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[#E6E1DE] bg-white font-display text-[13.5px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (liveGpsActive && !manualEdited) {
                onClose();
                return;
              }
              const fallbackPreset =
                DEPOK_PRESETS.find((p) => p.area === activeArea) ??
                DEPOK_PRESETS[0];
              onSave({
                area: activeArea || DEPOK_PILOT_LOCATION.area,
                address:
                  activeAddress.trim() || DEPOK_PILOT_LOCATION.address,
                coords: activeCoords ?? fallbackPreset.coords,
              });
            }}
            className="h-12 flex-[1.6] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            {liveGpsActive && !manualEdited ? "Done" : "Save Location"}
          </button>
        </div>
      </div>
    </div>
  );
}
