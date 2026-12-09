"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  LocateFixed,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { LocationMiniMap } from "@/components/LocationMiniMap";
import {
  DEPOK_SERVICE_AREAS,
  isAddressFarFromGps,
} from "@/components/depokAreaGuard";
import { useDemoApp } from "@/components/DemoAppProvider";
import { DEPOK_PILOT_CENTER, DEPOK_PILOT_LOCATION } from "@/lib/geo";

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
      initialPrivacyHideAddress={privacyHideAddress}
      onStartLiveGps={startLiveGps}
      onStopLiveGps={stopLiveGps}
      onClose={() => setLocationModalOpen(false)}
      onSave={(nextLoc, nextPrivacy) => {
        setPrivacyHideAddress(nextPrivacy);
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
  initialPrivacyHideAddress,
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
  initialPrivacyHideAddress: boolean;
  onStartLiveGps: () => void;
  onStopLiveGps: (switchToDepokPilot?: boolean) => void;
  onClose: () => void;
  onSave: (
    loc: {
      area: string;
      address: string;
      coords?: { lat: number; lng: number };
    },
    privacyHideAddress: boolean
  ) => void;
}) {
  const matchedPreset = DEPOK_SERVICE_AREAS.find(
    (p) => p.area === liveLocation.area
  );
  const [manualEdited, setManualEdited] = useState(false);
  const [selectedArea, setSelectedArea] = useState(liveLocation.area);
  const [streetAddress, setStreetAddress] = useState(liveLocation.address);
  const [draftPrivacy, setDraftPrivacy] = useState(initialPrivacyHideAddress);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    liveLocation.coords ?? matchedPreset?.coords ?? DEPOK_PILOT_CENTER
  );

  const activeArea =
    liveGpsActive && !manualEdited ? liveLocation.area : selectedArea;
  const activeAddress =
    liveGpsActive && !manualEdited ? liveLocation.address : streetAddress;
  const activeCoords =
    liveGpsActive && liveLocation.coords ? liveLocation.coords : coords;

  const showDistanceMismatch = isAddressFarFromGps({
    gpsActive: liveGpsActive,
    gpsCoords: activeCoords,
    gpsAreaLabel: liveLocation.area,
    typedAddress: activeAddress,
  });

  const isDirty =
    activeArea.trim() !== liveLocation.area.trim() ||
    activeAddress.trim() !== liveLocation.address.trim() ||
    draftPrivacy !== initialPrivacyHideAddress;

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
            className="h-12 flex-1 rounded-xl border border-[#E6E1DE] bg-white font-display text-[13.5px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (liveGpsActive && !manualEdited && !isDirty) {
                onClose();
                return;
              }
              const fallbackPreset =
                DEPOK_SERVICE_AREAS.find((p) => p.area === activeArea) ??
                DEPOK_SERVICE_AREAS[0];
              onSave(
                {
                  area: activeArea || DEPOK_PILOT_LOCATION.area,
                  address:
                    activeAddress.trim() || DEPOK_PILOT_LOCATION.address,
                  coords: activeCoords ?? fallbackPreset.coords,
                },
                draftPrivacy
              );
            }}
            className="h-12 flex-[1.6] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            {liveGpsActive && !manualEdited && !isDirty
              ? "Done"
              : "Save Location"}
          </button>
        </div>
      )}
    >
      <div className="space-y-4">
        {/* 1. Quick Area Chips */}
        <div>
          <span className="block text-left text-[12px] font-bold text-[#302421]">
            Depok Service Areas
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DEPOK_SERVICE_AREAS.map((preset) => {
              const active = !liveGpsActive && activeArea === preset.area;
              return (
                <button
                  key={preset.id}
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
                  className={`tm-tab-morph active:scale-[0.97] inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-center text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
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
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-left text-[11.5px] text-[#6B625E]">
            Quick area pick if you prefer not to share GPS
          </p>
        </div>

        {/* 2. Prominent Centered Live GPS Action */}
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
            <ShieldCheck
              size={12}
              strokeWidth={1.75}
              className="shrink-0 text-[#15803D]"
            />
            <span>
              Used only while the app is open to calculate nearby technician
              distance.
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
              className="tm-tactile mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#302421] bg-white font-display text-[12.5px] font-bold text-[#302421] transition-colors hover:bg-[#F6F6F6] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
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
              className="tm-tactile mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FEECEB] font-display text-[13px] font-bold text-[#E63E32] transition-colors hover:bg-[#FDE2E0] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-70"
            >
              <LocateFixed size={15} strokeWidth={2} className="shrink-0" />
              <span>
                {liveGpsLoading
                  ? "Detecting GPS..."
                  : "Allow Live Location (GPS)"}
              </span>
            </button>
          )}

          {liveGpsError && (
            <p className="mt-2 rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#6B625E]">
              {liveGpsError}
            </p>
          )}
        </div>

        {/* 3. Live Mini-Map Preview */}
        <LocationMiniMap
          lat={activeCoords.lat}
          lng={activeCoords.lng}
          areaLabel={activeArea}
          isLiveGps={liveGpsActive}
        />

        {/* 4. Editable Street Address Detail + Distance Mismatch Warning */}
        <div className="text-left">
          <label className="block">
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
                setManualEdited(true);
                setStreetAddress(e.target.value);
              }}
              placeholder="Enter street address..."
              className="mt-1.5 h-11 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[13px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
            />
          </label>

          {showDistanceMismatch && (
            <div
              role="alert"
              className="mt-2 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[12px] font-medium leading-snug text-[#B45309]"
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

        {/* 5. Address Privacy Switch */}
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
            aria-checked={draftPrivacy}
            aria-label="Hide exact address until technician accepts"
            onClick={() => setDraftPrivacy((prev) => !prev)}
            className={`relative flex h-6 w-10 shrink-0 items-center rounded-lg p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
              draftPrivacy ? "bg-[#15803D]" : "bg-[#D6CFCB]"
            }`}
          >
            <span
              className={`h-5 w-4 rounded-md bg-white transition-transform ${
                draftPrivacy ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>
    </FloatingBottomSheet>
  );
}
