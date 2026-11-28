"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, LocateFixed, MapPin, X } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";

interface LocationPreset {
  area: string;
  address: string;
  coords: { lat: number; lng: number };
}

const DEFAULT_COORDS = { lat: -6.3645, lng: 106.824 };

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

interface NominatimAddress {
  road?: string;
  house_number?: string;
  neighbourhood?: string;
  quarter?: string;
  suburb?: string;
  village?: string;
  city_district?: string;
  town?: string;
  city?: string;
  county?: string;
  municipality?: string;
  state?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

function formatNominatimLocation(
  data: NominatimResponse | null,
  lat: number,
  lng: number
): { area: string; address: string } {
  const addr = data?.address;
  const fallbackCoordLabel = `Current GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

  if (!addr) {
    return {
      area: "Current Location",
      address: data?.display_name || fallbackCoordLabel,
    };
  }

  const locality =
    addr.village ||
    addr.suburb ||
    addr.neighbourhood ||
    addr.quarter ||
    addr.city_district ||
    addr.town ||
    "";

  const rawCity =
    addr.city || addr.municipality || addr.county || addr.state || "";
  const city = rawCity.replace(/^Kota\s+/i, "").trim();

  const areaParts = [locality, city].filter(Boolean);
  const uniqueAreaParts = areaParts.filter(
    (part, idx) =>
      areaParts.findIndex((p) => p.toLowerCase() === part.toLowerCase()) === idx
  );

  const area = uniqueAreaParts.join(", ") || "Current Location";

  const streetPart = [addr.road, addr.house_number].filter(Boolean).join(" ");
  const districtPart =
    addr.city_district && addr.city_district !== locality
      ? addr.city_district
      : "";
  const addressParts = [streetPart, area, districtPart].filter(Boolean);

  return {
    area,
    address:
      addressParts.length > 0
        ? addressParts.join(", ")
        : data?.display_name || fallbackCoordLabel,
  };
}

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
      initialCoords={userLocation.coords}
      onClose={() => setLocationModalOpen(false)}
      onSyncLive={(nextLoc) => {
        setUserLocation(nextLoc);
      }}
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
  initialCoords,
  onClose,
  onSyncLive,
  onSave,
}: {
  initialArea: string;
  initialAddress: string;
  initialCoords?: { lat: number; lng: number };
  onClose: () => void;
  onSyncLive: (loc: {
    area: string;
    address: string;
    coords?: { lat: number; lng: number };
  }) => void;
  onSave: (loc: {
    area: string;
    address: string;
    coords?: { lat: number; lng: number };
  }) => void;
}) {
  const matchedPreset = DEPOK_PRESETS.find((p) => p.area === initialArea);
  const [selectedArea, setSelectedArea] = useState(initialArea);
  const [streetAddress, setStreetAddress] = useState(initialAddress);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    initialCoords ?? matchedPreset?.coords ?? DEFAULT_COORDS
  );
  const [locating, setLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{
    kind: "success" | "info";
    text: string;
  } | null>(null);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleUseCurrentLocation() {
    if (locating) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus({
        kind: "info",
        text: "GPS is unavailable in this browser — keeping your Depok preset.",
      });
      return;
    }

    setLocating(true);
    setGpsStatus(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        let nominatimData: NominatimResponse | null = null;

        const controller = new AbortController();
        const timerId = window.setTimeout(() => controller.abort(), 4500);
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
            {
              signal: controller.signal,
              headers: {
                "Accept-Language": "id,en",
              },
            }
          );
          if (res.ok) {
            nominatimData = (await res.json()) as NominatimResponse;
          }
        } catch {
          // Graceful fallback to coordinates label when Nominatim times out or fails
        } finally {
          window.clearTimeout(timerId);
        }

        const formatted = formatNominatimLocation(nominatimData, lat, lng);
        const nextCoords = { lat, lng };
        onSyncLive({
          area: formatted.area,
          address: formatted.address,
          coords: nextCoords,
        });

        if (!isMountedRef.current) return;
        setCoords(nextCoords);
        setSelectedArea(formatted.area);
        setStreetAddress(formatted.address);
        setGpsStatus({
          kind: "success",
          text: `Location detected: ${formatted.area}`,
        });
        setLocating(false);
      },
      () => {
        if (!isMountedRef.current) return;
        setGpsStatus({
          kind: "info",
          text: "Location permission denied or unavailable — using your Depok preset.",
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center p-0 md:items-center md:p-4"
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

      <div className="relative z-[70] flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border border-[#E6E1DE] bg-white animate-sheet-up md:rounded-[20px]">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE] md:hidden" />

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
            onClick={() => void handleUseCurrentLocation()}
            disabled={locating}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] font-display text-[13.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-70"
          >
            <LocateFixed
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[#E63E32]"
            />
            <span>
              {locating ? "Detecting GPS..." : "Use My Current Location"}
            </span>
          </button>

          {gpsStatus && (
            <p
              className={`rounded-lg px-3 py-2 text-left text-[11.5px] font-medium ${
                gpsStatus.kind === "success"
                  ? "bg-[#F0FDF4] text-[#15803D]"
                  : "border border-[#E6E1DE] bg-[#FAF8F7] text-[#6B625E]"
              }`}
            >
              {gpsStatus.text}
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
                      setCoords(preset.coords);
                      setGpsStatus(null);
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
            onClick={() => {
              const fallbackPreset =
                DEPOK_PRESETS.find((p) => p.area === selectedArea) ??
                DEPOK_PRESETS[0];
              onSave({
                area: selectedArea || "Kukusan, Depok",
                address:
                  streetAddress.trim() ||
                  "Jl. Kukusan Raya No. 18, Beji, Depok",
                coords: coords ?? fallbackPreset.coords,
              });
            }}
            className="h-12 flex-[1.6] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Save Location
          </button>
        </div>
      </div>
    </div>
  );
}
