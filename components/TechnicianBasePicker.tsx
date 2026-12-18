"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Compass,
  Crosshair,
  Loader2,
  Lock,
  MapPin,
  Search,
} from "lucide-react";
import { LocationMiniMap } from "@/components/LocationMiniMap";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import { resolveText } from "@/lib/demoLocalization";
import {
  DEPOK_PILOT_CENTER,
  reverseGeocodeNominatim,
  type GeoCoords,
} from "@/lib/geo";
import {
  TECH_SERVICE_RADIUS_OPTIONS,
  type TechnicianBaseLocation,
} from "@/lib/technicianLocation";

interface TechnicianBasePickerProps {
  value: TechnicianBaseLocation;
  onChange: (next: TechnicianBaseLocation) => void;
  defaultMapExpanded?: boolean;
  compact?: boolean;
}

export function TechnicianBasePicker({
  value,
  onChange,
  defaultMapExpanded = false,
  compact = false,
}: TechnicianBasePickerProps) {
  const { tr, locale } = useLanguage();
  const [mapOpen, setMapOpen] = useState(defaultMapExpanded);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [helperMsg, setHelperMsg] = useState<BilingualText | null>(null);

  const geocodeTimerRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      if (geocodeTimerRef.current !== null) {
        window.clearTimeout(geocodeTimerRef.current);
      }
    };
  }, []);

  function handlePinMoved(coords: GeoCoords) {
    setHelperMsg(null);
    onChange({
      ...valueRef.current,
      coords,
    });

    if (geocodeTimerRef.current !== null) {
      window.clearTimeout(geocodeTimerRef.current);
    }
    setGeocoding(true);
    geocodeTimerRef.current = window.setTimeout(() => {
      void reverseGeocodeNominatim(coords.lat, coords.lng)
        .then((res) => {
          onChange({
            ...valueRef.current,
            coords,
            areaLabel: res.area || valueRef.current.areaLabel,
          });
        })
        .catch(() => {
          // Keep previous area label if offline
        })
        .finally(() => {
          setGeocoding(false);
        });
    }, 350);
  }

  function handleUseGps() {
    setHelperMsg(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setHelperMsg(
        bi(
          "GPS is unavailable in this browser. Search or adjust the pin.",
          "GPS tidak tersedia di browser ini. Cari area atau geser pin di peta."
        )
      );
      setMapOpen(true);
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        try {
          const geo = await reverseGeocodeNominatim(coords.lat, coords.lng);
          onChange({
            ...valueRef.current,
            coords,
            areaLabel: geo.area || valueRef.current.areaLabel,
          });
          setMapOpen(true);
        } catch {
          onChange({
            ...valueRef.current,
            coords,
          });
          setMapOpen(true);
        } finally {
          setGpsLoading(false);
        }
      },
      () => {
        setGpsLoading(false);
        setMapOpen(true);
        setHelperMsg(
          bi(
            "Location permission declined. Search your area or drag the map pin.",
            "Izin lokasi ditolak. Cari area Anda atau geser pin di peta."
          )
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }

  async function handleAreaSearch() {
    const q = searchQuery.trim();
    if (!q || searching) return;
    setSearching(true);
    setHelperMsg(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("Search failed");
      const items = (await res.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
      }>;
      const top = items?.[0];
      const lat = Number(top?.lat);
      const lng = Number(top?.lon);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const coords = {
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
        };
        const geo = await reverseGeocodeNominatim(coords.lat, coords.lng).catch(
          () => ({ area: q, address: top?.display_name || q })
        );
        onChange({
          ...valueRef.current,
          coords,
          areaLabel: geo.area || q,
        });
        setMapOpen(true);
      } else {
        setHelperMsg(
          bi(
            "Area not found. Try a district + city name like Beji, Depok.",
            "Area tidak ditemukan. Coba nama kecamatan + kota, misalnya Beji, Depok."
          )
        );
      }
    } catch {
      setHelperMsg(
        bi(
          "Could not search area right now. Adjust the pin on the map instead.",
          "Pencarian area sedang tidak bisa dipakai. Silakan geser pin di peta."
        )
      );
      setMapOpen(true);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div
      data-testid="tech-base-location-picker"
      className={compact ? "space-y-3" : "space-y-3.5"}
    >
      {/* 1. Base Location (GPS + Area Search + Draggable Map Pin) */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
            <MapPin
              size={14}
              strokeWidth={1.85}
              className="text-[var(--accent-primary)]"
            />
            <span>{tr("Work Area", "Area Kerja")}</span>
          </span>
          <button
            type="button"
            data-testid="tech-use-gps-btn"
            disabled={gpsLoading}
            onClick={handleUseGps}
            className="tm-tactile inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] disabled:opacity-60"
          >
            {gpsLoading ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Crosshair
                size={12}
                strokeWidth={2}
                className="text-[var(--accent-primary)]"
              />
            )}
            <span>{tr("Use Current GPS", "Pakai GPS Saat Ini")}</span>
          </button>
        </div>

        {/* Area Search Row */}
        <div className="mt-2 flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search
              size={14}
              strokeWidth={1.8}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-secondary)]"
            />
            <input
              type="text"
              data-testid="tech-area-search-input"
              placeholder={tr(
                "Search area (e.g. Kukusan, Depok)",
                "Cari area (mis. Kukusan, Depok)"
              )}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleAreaSearch();
                }
              }}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-8 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={searching || !searchQuery.trim()}
            onClick={() => void handleAreaSearch()}
            className="tm-tactile flex h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] disabled:opacity-50"
          >
            {searching ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              tr("Find", "Cari")
            )}
          </button>
        </div>

        {/* Detected Public Area Label + Toggle Map */}
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold text-[var(--text-secondary)]">
              {tr("Public Area Label", "Label Area Publik")}
            </div>
            <div
              data-testid="tech-base-area-label"
              className="truncate text-[12.5px] font-extrabold text-[var(--text-primary)]"
            >
              {value.areaLabel || "Kukusan, Depok"}
            </div>
          </div>
          <button
            type="button"
            data-testid="tech-toggle-map-pin-btn"
            onClick={() => setMapOpen((v) => !v)}
            className="shrink-0 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent-primary)]"
          >
            {mapOpen
              ? tr("Hide Map", "Sembunyikan Peta")
              : tr("Adjust Pin on Map", "Atur Pin di Peta")}
          </button>
        </div>

        {mapOpen && (
          <div className="mt-2">
            <LocationMiniMap
              lat={value.coords?.lat ?? DEPOK_PILOT_CENTER.lat}
              lng={value.coords?.lng ?? DEPOK_PILOT_CENTER.lng}
              areaLabel={value.areaLabel || "Kukusan, Depok"}
              interactive
              isGeocoding={geocoding}
              onPickCoords={handlePinMoved}
            />
          </div>
        )}

        {helperMsg && (
          <p className="mt-1.5 text-[11px] font-semibold text-[var(--warning-title)]">
            {resolveText(locale, helperMsg)}
          </p>
        )}
      </div>

      {/* 2. Complete Base Address (Private, UU PDP) */}
      <div>
        <label
          htmlFor="tech-private-base-address"
          className="block text-[12px] font-bold text-[var(--text-primary)]"
        >
          {tr("Home Address (Private)", "Alamat Domisili (Privat)")}
        </label>
        <textarea
          id="tech-private-base-address"
          data-testid="tech-private-base-address"
          rows={2}
          required
          placeholder={tr(
            "Street name, house/workshop number, and landmark for ToolMate verification...",
            "Nama jalan, nomor rumah/bengkel, dan patokan untuk verifikasi ToolMate..."
          )}
          value={value.privateBaseAddress}
          onChange={(e) =>
            onChange({
              ...value,
              privateBaseAddress: e.target.value,
            })
          }
          className="mt-1 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
        />
        <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-[11px] leading-snug text-[var(--text-secondary)]">
          <Lock
            size={12}
            strokeWidth={1.9}
            className="mt-0.5 shrink-0 text-[var(--success-fg)]"
          />
          <span>
            {tr(
              "Private under UU PDP: Your full address is never shown publicly. Homeowners only see your general area label and coverage radius.",
              "Dilindungi UU PDP: alamat lengkap Anda tidak pernah ditampilkan ke publik. Pemilik rumah hanya melihat nama area dan jangkauan layanan Anda."
            )}
          </span>
        </div>
      </div>

      {/* 3. Max Service Radius Pills */}
      <div>
        <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
          <Compass
            size={14}
            strokeWidth={1.85}
            className="text-[var(--accent-primary)]"
          />
          <span>{tr("Max Service Radius", "Jangkauan Layanan Maksimal")}</span>
        </span>
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {TECH_SERVICE_RADIUS_OPTIONS.map((km) => {
            const active = value.serviceRadiusKm === km;
            return (
              <button
                key={km}
                type="button"
                data-testid={`tech-radius-pill-${km}`}
                onClick={() =>
                  onChange({
                    ...value,
                    serviceRadiusKm: km,
                  })
                }
                className={`flex h-9 items-center justify-center rounded-lg border text-[12px] font-bold transition-colors ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {km} km
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
          {tr(
            `You only appear in homeowner recommendations within ${value.serviceRadiusKm} km of your base.`,
            `Anda hanya muncul di rekomendasi pemilik rumah dalam ${value.serviceRadiusKm} km dari area kerja Anda.`
          )}
        </p>
      </div>
    </div>
  );
}
