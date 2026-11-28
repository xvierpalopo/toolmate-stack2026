"use client";

import React, { useEffect, useState } from "react";
import { Check, LocateFixed, MapPin, X } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";

const DEPOK_PRESETS = [
  {
    area: "Kukusan, Depok",
    address: "Jl. Kukusan Raya No. 18, Beji, Depok",
  },
  {
    area: "Margonda Raya, Depok",
    address: "Jl. Margonda Raya No. 214, Kemiri Muka, Depok",
  },
  {
    area: "Pondok Cina, Depok",
    address: "Jl. Pondok Cina No. 9, Beji, Depok",
  },
  {
    area: "Beji, Depok",
    address: "Jl. Nusantara Raya No. 42, Beji, Depok",
  },
  {
    area: "UI Campus Area, Depok",
    address: "Jl. Prof. DR. Miriam Budiardjo, Kukusan, Depok",
  },
];

export function LocationPickerModal() {
  const {
    locationModalOpen,
    setLocationModalOpen,
    userLocation,
    setUserLocation,
  } = useDemoApp();

  if (!locationModalOpen) return null;

  return (
    <LocationPickerModalInner
      initialArea={userLocation.area}
      initialAddress={userLocation.address}
      onClose={() => setLocationModalOpen(false)}
      onSave={(nextLoc) => {
        setUserLocation(nextLoc);
        setLocationModalOpen(false);
      }}
    />
  );
}

function LocationPickerModalInner({
  initialArea,
  initialAddress,
  onClose,
  onSave,
}: {
  initialArea: string;
  initialAddress: string;
  onClose: () => void;
  onSave: (loc: {
    area: string;
    address: string;
    coords?: { lat: number; lng: number };
  }) => void;
}) {
  const [selectedArea, setSelectedArea] = useState(initialArea);
  const [streetAddress, setStreetAddress] = useState(initialAddress);
  const [locating, setLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | undefined>(
    undefined
  );

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleUseCurrentLocation() {
    if (locating) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setSelectedArea("Kukusan, Depok");
      setStreetAddress("Jl. Kukusan Raya No. 18, Beji, Depok");
      setGpsStatus("GPS unavailable on this browser — defaulted to Kukusan, Depok.");
      return;
    }

    setLocating(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setCoords({ lat, lng });
        setSelectedArea("Kukusan, Depok");
        setStreetAddress(
          `Current GPS (${lat}, ${lng}) • Kukusan, Beji, Depok`
        );
        setGpsStatus("GPS location detected and synced.");
        setLocating(false);
      },
      () => {
        setSelectedArea("Kukusan, Depok");
        setStreetAddress("Jl. Kukusan Raya No. 18, Beji, Depok");
        setGpsStatus("Location permission declined — using Kukusan, Depok.");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 4000 }
    );
  }

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center p-0 @3xl:items-center @3xl:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Service Location"
    >
      <button
        type="button"
        aria-label="Close location modal"
        onClick={onClose}
        className="absolute inset-0 z-[65] cursor-default bg-[#302421]/50"
      />

      <div className="relative z-[70] flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border border-[#E6E1DE] bg-white animate-sheet-up @3xl:rounded-[20px]">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE] @3xl:hidden" />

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
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] font-display text-[13.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-70"
          >
            <LocateFixed
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[#E63E32]"
            />
            <span>{locating ? "Detecting GPS..." : "Use Current Location"}</span>
          </button>

          {gpsStatus && (
            <p className="rounded-lg bg-[#F0FDF4] px-3 py-2 text-left text-[11.5px] font-medium text-[#15803D]">
              {gpsStatus}
            </p>
          )}

          <div>
            <span className="block text-left text-[12px] font-bold text-[#302421]">
              Depok Service Areas
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEPOK_PRESETS.map((preset) => {
                const active = selectedArea === preset.area;
                return (
                  <button
                    key={preset.area}
                    type="button"
                    onClick={() => {
                      setSelectedArea(preset.area);
                      setStreetAddress(preset.address);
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
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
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
            onClick={() =>
              onSave({
                area: selectedArea || "Kukusan, Depok",
                address:
                  streetAddress.trim() ||
                  "Jl. Kukusan Raya No. 18, Beji, Depok",
                coords,
              })
            }
            className="h-12 flex-[1.6] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Save Location
          </button>
        </div>
      </div>
    </div>
  );
}
