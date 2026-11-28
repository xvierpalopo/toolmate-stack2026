"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair } from "lucide-react";
import type { TechnicianDirectoryItem } from "@/lib/demoFallback";

const DEFAULT_USER_LAT = -6.3645;
const DEFAULT_USER_LNG = 106.824;

const SEEDED_COORDS_BY_ID: Record<string, { lat: number; lng: number }> = {
  "22222222-2222-4222-8222-222222222201": { lat: -6.3676, lng: 106.8335 }, // Pak Budi
  "22222222-2222-4222-8222-222222222202": { lat: -6.3785, lng: 106.835 }, // Mas Andi
  "tech-ac-reza": { lat: -6.3765, lng: 106.817 }, // Bang Reza
  "22222222-2222-4222-8222-222222222203": { lat: -6.3735, lng: 106.813 }, // Agus Santoso
  "22222222-2222-4222-8222-222222222204": { lat: -6.378, lng: 106.8055 }, // Dedi Kurniawan
  "22222222-2222-4222-8222-222222222205": { lat: -6.356, lng: 106.8155 }, // Rizal Hidayat
  "22222222-2222-4222-8222-222222222206": { lat: -6.381, lng: 106.8425 }, // Yusuf Rahman
};

const AREA_FALLBACK_OFFSETS: Array<{ lat: number; lng: number }> = [
  { lat: -6.3688, lng: 106.8312 },
  { lat: -6.3748, lng: 106.8336 },
  { lat: -6.3732, lng: 106.8142 },
  { lat: -6.3578, lng: 106.8185 },
];

const routeCache = new Map<string, [number, number][]>();

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function resolveTechCoords(
  tech: TechnicianDirectoryItem,
  index: number
): { lat: number; lng: number } {
  if (
    tech.location &&
    Number.isFinite(tech.location.lat) &&
    Number.isFinite(tech.location.lng)
  ) {
    return { lat: tech.location.lat, lng: tech.location.lng };
  }
  const seeded = SEEDED_COORDS_BY_ID[tech.id];
  if (seeded) return seeded;
  return AREA_FALLBACK_OFFSETS[index % AREA_FALLBACK_OFFSETS.length];
}

function buildUserMarkerHtml(label: string): string {
  const safeLabel = escapeHtml(label);
  return `
    <div style="position:relative;width:0;height:0;pointer-events:auto;">
      <div style="position:absolute;left:0;top:-11px;transform:translate(-50%,-100%);white-space:nowrap;border-radius:9999px;border:1.5px solid #302421;background:#FFFFFF;padding:3px 9px;font-family:var(--font-jakarta),ui-sans-serif,system-ui,sans-serif;font-size:11px;font-weight:700;line-height:1.2;color:#302421;">
        ${safeLabel}
      </div>
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:13px;height:13px;border-radius:9999px;background:#302421;border:2px solid #FFFFFF;"></div>
    </div>
  `;
}

function buildSelectedTechMarkerHtml(
  name: string,
  distanceKm: number
): string {
  const safeName = escapeHtml(name);
  const safeDist = Number.isFinite(distanceKm)
    ? distanceKm.toFixed(1)
    : "0.8";
  return `
    <div style="position:relative;width:0;height:0;pointer-events:auto;">
      <button type="button" aria-label="${safeName} (${safeDist} km)" style="position:absolute;left:0;top:0;transform:translate(-50%,-100%);border:none;background:transparent;padding:0;margin:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;">
        <span style="margin-bottom:4px;white-space:nowrap;border-radius:6px;background:#302421;padding:3px 8px;font-family:var(--font-jakarta),ui-sans-serif,system-ui,sans-serif;font-size:11px;font-weight:700;line-height:1.2;color:#FFFFFF;">
          ${safeName} · ${safeDist} km
        </span>
        <svg width="26" height="32" viewBox="0 0 26 32" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;">
          <path d="M13 31C13 31 24 20.5 24 12.5C24 6.14873 19.0751 1 13 1C6.92487 1 2 6.14873 2 12.5C2 20.5 13 31 13 31Z" fill="#E63E32" stroke="#FFFFFF" stroke-width="2"/>
          <circle cx="13" cy="12" r="4.25" fill="#FFFFFF"/>
        </svg>
      </button>
    </div>
  `;
}

function buildOtherTechMarkerHtml(name: string, distanceKm: number): string {
  const safeName = escapeHtml(name);
  const safeDist = Number.isFinite(distanceKm)
    ? distanceKm.toFixed(1)
    : "1.5";
  return `
    <div style="position:relative;width:0;height:0;pointer-events:auto;">
      <button type="button" aria-label="Select ${safeName} (${safeDist} km)" title="${safeName} · ${safeDist} km" style="position:absolute;left:0;top:0;transform:translate(-50%,-100%);border:none;background:transparent;padding:0;margin:0;cursor:pointer;display:block;">
        <svg width="22" height="28" viewBox="0 0 22 28" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;">
          <path d="M11 27C11 27 20 17.8 20 11C20 5.47715 15.9706 1 11 1C6.02944 1 2 5.47715 2 11C2 17.8 11 27 11 27Z" fill="#FFFFFF" stroke="#302421" stroke-width="1.75"/>
          <circle cx="11" cy="10.5" r="3.5" fill="#E63E32"/>
        </svg>
      </button>
    </div>
  `;
}

export interface InteractiveLeafletMapProps {
  technicians: TechnicianDirectoryItem[];
  selectedTechId: string;
  onSelectTech?: (tech: TechnicianDirectoryItem) => void;
  onRecenter?: () => void;
  userLat?: number;
  userLng?: number;
  userAreaLabel?: string;
  compact?: boolean;
  hideOtherPins?: boolean;
}

export default function InteractiveLeafletMap({
  technicians,
  selectedTechId,
  onSelectTech,
  onRecenter,
  userLat,
  userLng,
  userAreaLabel = "You · Rani",
  hideOtherPins = false,
}: InteractiveLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const onSelectTechRef = useRef(onSelectTech);
  const onRecenterRef = useRef(onRecenter);

  useEffect(() => {
    onSelectTechRef.current = onSelectTech;
    onRecenterRef.current = onRecenter;
  }, [onSelectTech, onRecenter]);

  const lastListKeyRef = useRef<string>("");
  const lastSelectedKeyRef = useRef<string>("");

  const originLat =
    typeof userLat === "number" && Number.isFinite(userLat)
      ? userLat
      : DEFAULT_USER_LAT;
  const originLng =
    typeof userLng === "number" && Number.isFinite(userLng)
      ? userLng
      : DEFAULT_USER_LNG;

  const badgeLabel = useMemo(() => {
    if (userAreaLabel.includes("You")) {
      return userAreaLabel.slice(0, 22);
    }
    const shortArea = userAreaLabel.split(",")[0]?.trim() || "Kukusan";
    return `You · ${shortArea}`.slice(0, 22);
  }, [userAreaLabel]);

  const resolvedEntries = useMemo(
    () =>
      technicians.map((tech, index) => ({
        tech,
        coords: resolveTechCoords(tech, index),
      })),
    [technicians]
  );

  const selectedEntry = useMemo(
    () =>
      resolvedEntries.find((entry) => entry.tech.id === selectedTechId) ||
      resolvedEntries[0],
    [resolvedEntries, selectedTechId]
  );

  const visibleEntries = useMemo(
    () =>
      hideOtherPins
        ? selectedEntry
          ? [selectedEntry]
          : []
        : resolvedEntries,
    [hideOtherPins, resolvedEntries, selectedEntry]
  );

  const fitBoundsToPoints = useCallback(
    (points: [number, number][], animate: boolean) => {
      const map = mapRef.current;
      if (!map || points.length === 0) return;
      if (points.length === 1) {
        map.setView(points[0], 15, { animate });
        return;
      }
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, {
        paddingTopLeft: [44, 52],
        paddingBottomRight: [56, 48],
        maxZoom: 15,
        animate,
      });
    },
    []
  );

  // Initialize Leaflet map once on client mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [originLat, originLng],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        maxNativeZoom: 18,
        maxZoom: 19,
      }
    ).addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);

    L.control
      .attribution({
        position: "bottomleft",
        prefix: false,
      })
      .addAttribution("Tiles © Esri · © OpenStreetMap")
      .addTo(map);

    const routeLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    routeLayerRef.current = routeLayer;
    markersLayerRef.current = markersLayer;
    setMapReady(true);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize({ pan: false });
          })
        : null;
    resizeObserver?.observe(el);

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markersLayerRef.current = null;
      lastListKeyRef.current = "";
      lastSelectedKeyRef.current = "";
      setMapReady(false);
    };
    // Map instance initializes once at mount; coordinate updates sync via dedicated effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render custom User & Technician HTML markers + auto-fit bounds cleanly
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    if (!mapReady || !map || !markersLayer) return;

    markersLayer.clearLayers();

    const userIcon = L.divIcon({
      className: "tm-map-div-icon",
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      html: buildUserMarkerHtml(badgeLabel),
    });

    L.marker([originLat, originLng], {
      icon: userIcon,
      zIndexOffset: 600,
      interactive: false,
    }).addTo(markersLayer);

    for (const { tech, coords } of visibleEntries) {
      const isSelected = tech.id === selectedEntry?.tech.id;
      const icon = L.divIcon({
        className: "tm-map-div-icon",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: isSelected
          ? buildSelectedTechMarkerHtml(tech.name, tech.distance_km)
          : buildOtherTechMarkerHtml(tech.name, tech.distance_km),
      });

      const marker = L.marker([coords.lat, coords.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : 400,
        interactive: true,
      }).addTo(markersLayer);

      marker.on("click", () => {
        onSelectTechRef.current?.(tech);
      });
    }

    const listKey = `${originLat.toFixed(4)},${originLng.toFixed(4)}|${hideOtherPins}|${visibleEntries
      .map((entry) => entry.tech.id)
      .join(",")}`;
    const selectedKey = selectedEntry
      ? `${selectedEntry.tech.id}@${selectedEntry.coords.lat.toFixed(4)},${selectedEntry.coords.lng.toFixed(4)}`
      : "";

    if (lastListKeyRef.current !== listKey) {
      const animate = lastListKeyRef.current !== "";
      lastListKeyRef.current = listKey;
      lastSelectedKeyRef.current = selectedKey;
      const allPoints: [number, number][] = [
        [originLat, originLng],
        ...visibleEntries.map(
          (entry): [number, number] => [entry.coords.lat, entry.coords.lng]
        ),
      ];
      fitBoundsToPoints(allPoints, animate);
    } else if (lastSelectedKeyRef.current !== selectedKey && selectedEntry) {
      lastSelectedKeyRef.current = selectedKey;
      fitBoundsToPoints(
        [
          [originLat, originLng],
          [selectedEntry.coords.lat, selectedEntry.coords.lng],
        ],
        true
      );
    }
  }, [
    badgeLabel,
    fitBoundsToPoints,
    hideOtherPins,
    mapReady,
    originLat,
    originLng,
    selectedEntry,
    visibleEntries,
  ]);

  // Draw OSRM real driving road route (with fast silent fallback on failure/timeout)
  const selectedCoordsLat = selectedEntry?.coords.lat;
  const selectedCoordsLng = selectedEntry?.coords.lng;

  useEffect(() => {
    const routeLayer = routeLayerRef.current;
    if (!mapReady || !routeLayer) return;

    routeLayer.clearLayers();
    if (
      typeof selectedCoordsLat !== "number" ||
      typeof selectedCoordsLng !== "number"
    ) {
      return;
    }

    const fallbackLatLngs: [number, number][] = [
      [selectedCoordsLat, selectedCoordsLng],
      [originLat, originLng],
    ];

    const cacheKey = `${selectedCoordsLat.toFixed(5)},${selectedCoordsLng.toFixed(5)}->${originLat.toFixed(5)},${originLng.toFixed(5)}`;
    const cached = routeCache.get(cacheKey);

    const polyline = L.polyline(cached ?? fallbackLatLngs, {
      color: "#E63E32",
      weight: 3,
      dashArray: "6 6",
      opacity: 0.9,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    }).addTo(routeLayer);

    if (cached) return;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);
    let active = true;

    const url = `https://router.project-osrm.org/route/v1/driving/${selectedCoordsLng},${selectedCoordsLat};${originLng},${originLat}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            routes?: Array<{
              geometry?: { coordinates?: Array<[number, number]> };
            }>;
          } | null
        ) => {
          if (!active || !json) return;
          const coords = json.routes?.[0]?.geometry?.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) return;
          const latLngs: [number, number][] = coords.map(([lng, lat]) => [
            lat,
            lng,
          ]);
          routeCache.set(cacheKey, latLngs);
          polyline.setLatLngs(latLngs);
        }
      )
      .catch(() => {
        // Silent fallback keeps straight dashed line if OSRM is unreachable or times out
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [mapReady, originLat, originLng, selectedCoordsLat, selectedCoordsLng]);

  function handleRecenterClick() {
    const points: [number, number][] = hideOtherPins
      ? selectedEntry
        ? [
            [originLat, originLng],
            [selectedEntry.coords.lat, selectedEntry.coords.lng],
          ]
        : [[originLat, originLng]]
      : [
          [originLat, originLng],
          ...visibleEntries.map(
            (entry): [number, number] => [entry.coords.lat, entry.coords.lng]
          ),
        ];
    fitBoundsToPoints(points, true);
    onRecenterRef.current?.();
  }

  return (
    <div className="toolmate-leaflet-container relative h-full w-full select-none">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Depok interactive service area map"
      />
      <button
        type="button"
        onClick={handleRecenterClick}
        aria-label="Recenter map"
        title="Recenter map"
        className="absolute right-2.5 bottom-2.5 z-[1001] inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-2.5 text-[11.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
      >
        <Crosshair size={14} strokeWidth={1.75} />
        <span>Recenter</span>
      </button>
    </div>
  );
}
