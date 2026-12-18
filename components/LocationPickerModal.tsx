"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Home,
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { LocationMiniMap } from "@/components/LocationMiniMap";
import {
  SERVICE_CITY_PRESETS,
  isAddressFarFromGps,
} from "@/components/depokAreaGuard";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  DEPOK_PILOT_CENTER,
  DEPOK_PILOT_LOCATION,
  findNearestServiceHub,
  reverseGeocodeNominatim,
} from "@/lib/geo";
import type { SavedHomeLocation } from "@/lib/homeLocation";

export function LocationPickerModal() {
  const {
    locationModalOpen,
    locationModalMode,
    setLocationModalOpen,
    userLocation,
    setUserLocation,
    savedHomeLocation,
    saveHomeLocation,
    clearSavedHomeLocation,
    liveGpsActive,
    liveGpsLoading,
    liveGpsError,
    setPrivacyHideAddress,
    startLiveGps,
  } = useDemoApp();

  if (!locationModalOpen) return null;

  const initialLocation =
    locationModalMode === "home" && savedHomeLocation
      ? {
          area: savedHomeLocation.area,
          address: savedHomeLocation.address,
          coords: savedHomeLocation.coords,
        }
      : userLocation;

  return (
    <LocationPickerModalInner
      key={`${locationModalMode}-${savedHomeLocation?.updatedAt ?? "none"}`}
      mode={locationModalMode}
      liveLocation={initialLocation}
      savedHomeLocation={savedHomeLocation}
      liveGpsActive={liveGpsActive}
      liveGpsLoading={liveGpsLoading}
      liveGpsError={liveGpsError}
      onStartLiveGps={startLiveGps}
      onClose={() => setLocationModalOpen(false)}
      onClearHome={async () => {
        await clearSavedHomeLocation();
        setLocationModalOpen(false);
      }}
      onSave={async (nextLoc, alsoSaveAsHome) => {
        setPrivacyHideAddress(true);
        if (locationModalMode === "home") {
          await saveHomeLocation(nextLoc, { applyToCurrentOrder: true });
        } else {
          setUserLocation(nextLoc);
          if (alsoSaveAsHome) {
            await saveHomeLocation(nextLoc, { applyToCurrentOrder: false });
          }
        }
        setLocationModalOpen(false);
      }}
    />
  );
}

function LocationPickerModalInner({
  mode,
  liveLocation,
  savedHomeLocation,
  liveGpsActive,
  liveGpsLoading,
  liveGpsError,
  onStartLiveGps,
  onClose,
  onClearHome,
  onSave,
}: {
  mode: "order" | "home";
  liveLocation: {
    area: string;
    address: string;
    coords?: { lat: number; lng: number };
  };
  savedHomeLocation: SavedHomeLocation | null;
  liveGpsActive: boolean;
  liveGpsLoading: boolean;
  liveGpsError: string | null;
  onStartLiveGps: () => void;
  onClose: () => void;
  onClearHome: () => Promise<void>;
  onSave: (
    loc: {
      area: string;
      address: string;
      coords?: { lat: number; lng: number };
    },
    alsoSaveAsHome: boolean
  ) => Promise<void>;
}) {
  const { tr } = useLanguage();
  const matchedPreset = SERVICE_CITY_PRESETS.find(
    (p) => p.area === liveLocation.area
  );
  const [manualEdited, setManualEdited] = useState(false);
  const [selectedArea, setSelectedArea] = useState(liveLocation.area);
  const [streetAddress, setStreetAddress] = useState(liveLocation.address);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    liveLocation.coords ?? matchedPreset?.coords ?? DEPOK_PILOT_CENTER
  );
  const [saveAsHomeChecked, setSaveAsHomeChecked] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeHint, setGeocodeHint] = useState<string | null>(null);

  const geocodeTimerRef = useRef<number | null>(null);
  const geocodeSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (geocodeTimerRef.current !== null) {
        window.clearTimeout(geocodeTimerRef.current);
      }
    };
  }, []);

  const cancelPendingGeocode = useCallback(() => {
    geocodeSeqRef.current += 1;
    if (geocodeTimerRef.current !== null) {
      window.clearTimeout(geocodeTimerRef.current);
      geocodeTimerRef.current = null;
    }
    setIsGeocoding(false);
  }, []);

  const handlePickMapCoords = useCallback(
    (picked: { lat: number; lng: number }) => {
      setManualEdited(true);
      setCoords(picked);
      setGeocodeHint(null);

      cancelPendingGeocode();
      const seq = geocodeSeqRef.current;
      setIsGeocoding(true);

      geocodeTimerRef.current = window.setTimeout(() => {
        void reverseGeocodeNominatim(picked.lat, picked.lng)
          .then(({ area, address }) => {
            if (geocodeSeqRef.current !== seq) return;
            const nearest = findNearestServiceHub(picked);
            const resolvedArea =
              area && area !== "Current Location" ? area : nearest.hub.area;
            const resolvedAddress =
              address ||
              `Pinned location (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)})`;
            setSelectedArea(resolvedArea);
            setStreetAddress(resolvedAddress);
            setGeocodeHint(
              area === "Current Location"
                ? "Pin moved. Edit street detail below if needed."
                : null
            );
          })
          .catch(() => {
            if (geocodeSeqRef.current !== seq) return;
            const nearest = findNearestServiceHub(picked);
            setSelectedArea(nearest.hub.area);
            setStreetAddress(
              `Pinned near ${nearest.hub.area} (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)})`
            );
            setGeocodeHint("Pin moved. Edit street detail below if needed.");
          })
          .finally(() => {
            if (geocodeSeqRef.current === seq) {
              setIsGeocoding(false);
            }
          });
      }, 350);
    },
    [cancelPendingGeocode]
  );

  const activeArea =
    liveGpsActive && !manualEdited ? liveLocation.area : selectedArea;
  const activeAddress =
    liveGpsActive && !manualEdited ? liveLocation.address : streetAddress;
  const activeCoords =
    liveGpsActive && !manualEdited && liveLocation.coords
      ? liveLocation.coords
      : coords;

  const nearestHub = findNearestServiceHub(activeCoords);
  const outsideServiceArea = nearestHub.outsideServiceArea;

  const showDistanceMismatch = isAddressFarFromGps({
    gpsActive: liveGpsActive && !manualEdited,
    gpsCoords: activeCoords,
    gpsAreaLabel: liveLocation.area,
    typedAddress: activeAddress,
  });

  const coordsChanged =
    !liveLocation.coords ||
    Math.abs(activeCoords.lat - liveLocation.coords.lat) > 0.0001 ||
    Math.abs(activeCoords.lng - liveLocation.coords.lng) > 0.0001;

  const isDirty =
    activeArea.trim() !== liveLocation.area.trim() ||
    activeAddress.trim() !== liveLocation.address.trim() ||
    coordsChanged ||
    saveAsHomeChecked ||
    (mode === "home" && !savedHomeLocation);

  const isHomeMode = mode === "home";

  return (
    <FloatingBottomSheet
      open
      onClose={onClose}
      title={isHomeMode ? tr("Saved Home Location", "Lokasi Rumah Tersimpan") : tr("Service Location", "Lokasi Layanan")}
      subtitle={
        isHomeMode
          ? tr("Default home pin for quick bookings", "Pin rumah utama untuk pemesanan cepat")
          : tr("Synced across nearby technician search & dispatch", "Dipakai untuk mencari teknisi terdekat & kunjungan")
      }
      ariaLabel={
        isHomeMode ? tr("Set Saved Home Location", "Atur Lokasi Rumah") : tr("Choose Service Location", "Pilih Lokasi Layanan")
      }
      hasUnsavedChanges={isDirty && !(isHomeMode && !savedHomeLocation && !manualEdited)}
      footer={({ requestClose }) => (
        <div className="space-y-2">
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={requestClose}
              className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
            >
              {tr("Cancel", "Batal")}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isDirty && !isHomeMode) {
                  onClose();
                  return;
                }
                const fallbackPreset =
                  SERVICE_CITY_PRESETS.find((p) => p.area === activeArea) ??
                  SERVICE_CITY_PRESETS[0];
                void onSave(
                  {
                    area: activeArea || DEPOK_PILOT_LOCATION.area,
                    address:
                      activeAddress.trim() || DEPOK_PILOT_LOCATION.address,
                    coords: activeCoords ?? fallbackPreset.coords,
                  },
                  saveAsHomeChecked
                );
              }}
              className="h-12 flex-[1.6] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
            >
              {isHomeMode
                ? tr("Save Home Location", "Simpan Lokasi Rumah")
                : !isDirty
                  ? tr("Done", "Selesai")
                  : tr("Save Location", "Simpan Lokasi")}
            </button>
          </div>
          {isHomeMode && savedHomeLocation && (
            <button
              type="button"
              onClick={() => void onClearHome()}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12px] font-bold text-[var(--danger-fg)] transition-colors hover:bg-[var(--danger-bg)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <Trash2 size={13} strokeWidth={1.85} />
              <span>{tr("Clear Saved Home", "Hapus Rumah Tersimpan")}</span>
            </button>
          )}
        </div>
      )}
    >
      <div className="space-y-4">
        {/* 0. Quick Use Saved Home (Order mode only, when home is saved) */}
        {!isHomeMode && savedHomeLocation && (
          <button
            type="button"
            onClick={() => {
              cancelPendingGeocode();
              setManualEdited(true);
              setSelectedArea(savedHomeLocation.area);
              setStreetAddress(savedHomeLocation.address);
              setCoords({ ...savedHomeLocation.coords });
              setGeocodeHint(null);
            }}
            className="tm-tactile flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-2.5 text-left transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--accent-primary)]">
                <Home size={15} strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                  {tr("Use Saved Home", "Pakai Rumah Tersimpan")}
                </div>
                <div className="truncate text-[11.5px] text-[var(--text-secondary)]">
                  {savedHomeLocation.area} · {savedHomeLocation.address}
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-bold text-white">
              {tr("Apply", "Pakai")}
            </span>
          </button>
        )}

        {/* 1. Interactive Draggable & Tap-to-Move Leaflet Map */}
        <div>
          <LocationMiniMap
            lat={activeCoords.lat}
            lng={activeCoords.lng}
            areaLabel={activeArea}
            isLiveGps={liveGpsActive && !manualEdited}
            interactive
            isGeocoding={isGeocoding}
            onPickCoords={handlePickMapCoords}
          />
          <p className="mt-1.5 text-left text-[11px] text-[var(--text-secondary)]">
            {tr(
              "Drag the pin or tap anywhere on the map to place your exact spot.",
              "Geser pin atau ketuk peta untuk menandai titik lokasi Anda."
            )}
          </p>
        </div>

        {/* 2. Opt-in Live GPS Status + Refresh GPS */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LocateFixed
                size={15}
                strokeWidth={1.75}
                className={
                  liveGpsActive && !manualEdited
                    ? "text-[var(--success-fg)]"
                    : "text-[var(--accent-primary)]"
                }
              />
              <span className="font-display text-[13px] font-bold text-[var(--text-primary)]">
                {tr("Use Current GPS (Optional)", "Pakai GPS Saat Ini (Opsional)")}
              </span>
            </div>
            <span className="inline-flex items-center rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--success-fg)]">
              {liveGpsActive && !manualEdited ? tr("Live GPS", "GPS Aktif") : activeArea}
            </span>
          </div>

          <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)]">
            <ShieldCheck
              size={12}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--success-fg)]"
            />
            <span>
              Opt-in only. You can also pin another address for family or rental
              units.
            </span>
          </p>

          <button
            type="button"
            onClick={() => {
              cancelPendingGeocode();
              setManualEdited(false);
              setGeocodeHint(null);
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
            <span>
              {liveGpsLoading
                ? tr("Detecting GPS...", "Mendeteksi GPS...")
                : tr("Use Current GPS", "Pakai GPS Saat Ini")}
            </span>
          </button>

          {liveGpsError && (
            <p className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
              {liveGpsError}
            </p>
          )}
        </div>

        {/* 3. Quick Area Presets (Clean Area, City format) */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[var(--text-primary)]">
              {tr("Quick Area Presets", "Pilih Area Cepat")}
            </span>
            <span className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
              {tr("1-tap jump", "1 ketuk")}
            </span>
          </div>
          <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
            {outsideServiceArea
              ? tr(
                  `Outside active hubs. Nearest hub is ${nearestHub.hub.area}, or pick an area below.`,
                  `Di luar area aktif. Area terdekat adalah ${nearestHub.hub.area}, atau pilih di bawah.`
                )
              : tr(
                  "Jump the map pin to an active service area anytime.",
                  "Pindahkan pin peta ke area layanan aktif kapan saja."
                )}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SERVICE_CITY_PRESETS.map((preset) => {
              const active = activeArea === preset.area;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    cancelPendingGeocode();
                    setManualEdited(true);
                    setSelectedArea(preset.area);
                    setStreetAddress(preset.address);
                    setCoords(preset.coords);
                    setGeocodeHint(null);
                  }}
                  className={`tm-tab-morph active:scale-[0.97] inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-center text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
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

        {/* 4. Editable Street Address Detail + Distance Mismatch Warning */}
        <div className="text-left">
          <label className="block">
            <span className="flex items-center justify-between gap-2 text-[12px] font-bold text-[var(--text-primary)]">
              <span className="flex items-center gap-1.5">
                <MapPin
                  size={13}
                  strokeWidth={1.65}
                  className="shrink-0 text-[var(--accent-primary)]"
                />
                {tr("Street Address Detail", "Detail Alamat Jalan")}
              </span>
              {isGeocoding && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)]">
                  <Loader2 size={11} className="animate-spin" />
                  <span>{tr("Looking up...", "Mencari alamat...")}</span>
                </span>
              )}
            </span>
            <input
              type="text"
              value={activeAddress}
              onChange={(e) => {
                setManualEdited(true);
                setStreetAddress(e.target.value);
              }}
              placeholder={tr(
                "Enter street address, house or unit number...",
                "Masukkan nama jalan, nomor rumah, atau unit..."
              )}
              className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
            />
          </label>

          {geocodeHint && (
            <p className="mt-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
              {geocodeHint}
            </p>
          )}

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
                {tr(
                  "Your typed address seems far from your GPS pin. Double-check so your technician arrives at the right place.",
                  "Alamat yang diketik tampak jauh dari pin GPS Anda. Periksa kembali agar teknisi datang ke lokasi yang tepat."
                )}
              </span>
            </div>
          )}
        </div>

        {/* Optional checkbox in Order mode to save as default home */}
        {!isHomeMode && (
          <label
            htmlFor="save-default-home-checkbox"
            className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-left"
          >
            <input
              id="save-default-home-checkbox"
              type="checkbox"
              checked={saveAsHomeChecked}
              onChange={(e) => setSaveAsHomeChecked(e.target.checked)}
              className="h-4 w-4 shrink-0 rounded border-[var(--border-subtle)] accent-[#E63E32]"
            />
            <span className="text-[12px] font-semibold text-[var(--text-primary)]">
              {tr("Save as my default home location", "Simpan sebagai alamat rumah utama")}
            </span>
          </label>
        )}

        {/* 5. Static UU PDP Address Privacy Trust Card (Always Active) */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-3 text-left">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--success-fg)]">
            <Lock size={14} strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                {tr("Address Privacy Protected", "Privasi Alamat Terlindungi")}
              </span>
              <span className="rounded-md bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
                {tr("Always On · UU PDP", "Selalu Aktif · UU PDP")}
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
              {tr(
                "Your exact street stays hidden until a verified technician accepts your order.",
                "Alamat lengkap Anda tetap tersembunyi sampai teknisi terverifikasi menerima pesanan."
              )}
            </p>
          </div>
        </div>
      </div>
    </FloatingBottomSheet>
  );
}
