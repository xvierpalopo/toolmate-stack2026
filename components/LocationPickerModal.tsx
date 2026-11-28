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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#302421]/45 p-0 @3xl:items-center @3xl:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Service Location"
    >
      <button
        type="button"
        aria-label="Close location modal"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full max-w-md rounded-t-[28px] border border-[#EFE3DE] bg-white p-5 shadow-card animate-sheet-up @3xl:rounded-[24px]">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E3D6D1] @3xl:hidden" />

        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-[18px] font-extrabold text-[#302421]">
              Service Location
            </h2>
            <p className="text-[12.5px] text-[#7A6A65]">
              Synced across nearby technician search &amp; dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3ECE9] text-[#302421]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-[#E63E32] bg-[#FFF1EC] font-display text-[13.5px] font-bold text-[#E63E32] transition-colors hover:bg-[#FFD5CF] disabled:opacity-70"
        >
          <LocateFixed size={16} strokeWidth={1.75} className="shrink-0" />
          <span>{locating ? "Detecting GPS..." : "Use Current Location"}</span>
        </button>

        {gpsStatus && (
          <p className="mt-2 rounded-[10px] bg-[#F0FDF4] px-3 py-1.5 text-[11.5px] font-medium text-[#15803D]">
            {gpsStatus}
          </p>
        )}

        <div className="mt-4">
          <span className="block text-[12px] font-bold text-[#302421]">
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
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? "border-[#E63E32] bg-[#FFD5CF] text-[#E63E32]"
                      : "border-[#EFE3DE] bg-[#FFF8F5] text-[#302421] hover:border-[#E63E32]"
                  }`}
                >
                  {active && (
                    <Check size={12} strokeWidth={1.65} className="shrink-0" />
                  )}
                  <span>{preset.area}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="mt-4 block">
          <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#302421]">
            <MapPin size={13} strokeWidth={1.65} className="shrink-0 text-[#E63E32]" />
            Street Address Detail
          </span>
          <input
            type="text"
            value={streetAddress}
            onChange={(e) => setStreetAddress(e.target.value)}
            placeholder="Enter street address..."
            className="mt-1.5 h-11 w-full rounded-[12px] border border-[#EFE3DE] bg-[#FFF8F5] px-3 text-[13px] text-[#302421] focus:border-[#E63E32] focus:outline-none"
          />
        </label>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-[14px] border border-[#EFE3DE] bg-white font-display text-[13.5px] font-bold text-[#7A6A65]"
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
            className="h-11 flex-[1.6] rounded-[14px] bg-[#E63E32] font-display text-[14px] font-bold text-white shadow-cta"
          >
            Save Location
          </button>
        </div>
      </div>
    </div>
  );
}
