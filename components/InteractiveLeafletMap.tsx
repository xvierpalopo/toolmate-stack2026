"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, Navigation } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { Locale } from "@/lib/i18n";
import type { TechnicianDirectoryItem } from "@/lib/demoFallback";
import { MULTI_REGION_COORDS_BY_ID } from "@/lib/multiRegionPros";
import { SERVICE_RADIUS_KM, haversineKm, parseGeoLocation } from "@/lib/geo";

const DEFAULT_USER_LAT = -6.3645;
const DEFAULT_USER_LNG = 106.824;
const MAX_LOCAL_ROUTE_KM = SERVICE_RADIUS_KM;

const SEEDED_COORDS_BY_ID: Record<string, { lat: number; lng: number }> = {
  "22222222-2222-4222-8222-222222222201": { lat: -6.3676, lng: 106.8335 }, // Pak Budi
  "22222222-2222-4222-8222-222222222202": { lat: -6.3785, lng: 106.835 }, // Mas Andi
  "22222222-2222-4222-8222-222222222225": { lat: -6.3765, lng: 106.817 }, // Bang Reza
  "22222222-2222-4222-8222-222222222203": { lat: -6.3735, lng: 106.813 }, // Agus Santoso
  "22222222-2222-4222-8222-222222222204": { lat: -6.378, lng: 106.8055 }, // Dedi Kurniawan
  "22222222-2222-4222-8222-222222222205": { lat: -6.356, lng: 106.8155 }, // Rizal Hidayat
  "22222222-2222-4222-8222-222222222206": { lat: -6.381, lng: 106.8425 }, // Yusuf Rahman
  ...MULTI_REGION_COORDS_BY_ID,
};

const AREA_FALLBACK_OFFSETS: Array<{ lat: number; lng: number }> = [
  { lat: -6.3688, lng: 106.8312 },
  { lat: -6.3748, lng: 106.8336 },
  { lat: -6.3732, lng: 106.8142 },
  { lat: -6.3578, lng: 106.8185 },
];

interface CachedRoute {
  key: string;
  latLngs: [number, number][];
  distanceKm: number;
  durationMin: number;
}

const routeCache = new Map<string, CachedRoute>();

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
  const parsed = parseGeoLocation(tech.location);
  if (parsed) return parsed;
  const seeded = SEEDED_COORDS_BY_ID[tech.id];
  if (seeded) return seeded;
  return AREA_FALLBACK_OFFSETS[index % AREA_FALLBACK_OFFSETS.length];
}

function estimateFallbackEtaMin(distanceKm: number): number {
  return Math.max(2, Math.round((distanceKm / 20) * 60));
}

function interpolatePolyline(
  latLngs: [number, number][],
  progress: number
): { pos: [number, number]; remainingLatLngs: [number, number][] } {
  if (latLngs.length === 0) {
    return { pos: [DEFAULT_USER_LAT, DEFAULT_USER_LNG], remainingLatLngs: [] };
  }
  if (latLngs.length === 1 || progress <= 0) {
    return { pos: latLngs[0], remainingLatLngs: latLngs };
  }
  if (progress >= 1) {
    const end = latLngs[latLngs.length - 1];
    return { pos: end, remainingLatLngs: [end] };
  }

  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < latLngs.length - 1; i++) {
    const dLat = latLngs[i + 1][0] - latLngs[i][0];
    const dLng = latLngs[i + 1][1] - latLngs[i][1];
    const len = Math.hypot(dLat, dLng);
    segLengths.push(len);
    totalLen += len;
  }

  if (totalLen === 0) {
    return { pos: latLngs[0], remainingLatLngs: latLngs };
  }

  const target = progress * totalLen;
  let walked = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (walked + segLen >= target || i === segLengths.length - 1) {
      const localRatio = segLen > 0 ? (target - walked) / segLen : 0;
      const clamped = Math.max(0, Math.min(1, localRatio));
      const [lat1, lng1] = latLngs[i];
      const [lat2, lng2] = latLngs[i + 1];
      const pos: [number, number] = [
        lat1 + (lat2 - lat1) * clamped,
        lng1 + (lng2 - lng1) * clamped,
      ];
      return {
        pos,
        remainingLatLngs: [pos, ...latLngs.slice(i + 1)],
      };
    }
    walked += segLen;
  }

  const end = latLngs[latLngs.length - 1];
  return { pos: end, remainingLatLngs: [end] };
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
  distanceKm: number,
  etaMin?: number | null,
  locale: Locale = "en"
): string {
  const safeName = escapeHtml(name);
  const safeDist = Number.isFinite(distanceKm)
    ? distanceKm.toFixed(1)
    : "0.8";
  const etaPart =
    typeof etaMin === "number" && etaMin > 0
      ? locale === "id"
        ? ` · ~${etaMin} mnt`
        : ` · ~${etaMin}m`
      : "";
  return `
    <div style="position:relative;width:0;height:0;pointer-events:auto;">
      <button type="button" aria-label="${safeName} (${safeDist} km)" style="position:absolute;left:0;top:0;transform:translate(-50%,-100%);border:none;background:transparent;padding:0;margin:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;">
        <span style="margin-bottom:3px;white-space:nowrap;border-radius:6px;background:#302421;padding:3px 8px;font-family:var(--font-jakarta),ui-sans-serif,system-ui,sans-serif;font-size:11px;font-weight:700;line-height:1.2;color:#FFFFFF;">
          ${safeName} · ${safeDist} km${etaPart}
        </span>
        <svg width="24" height="28" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;">
          <path d="M12 27C12 27 22 17.8 22 10.8C22 5.38761 17.5228 1 12 1C6.47715 1 2 5.38761 2 10.8C2 17.8 12 27 12 27Z" fill="#E63E32" stroke="#FFFFFF" stroke-width="2"/>
          <circle cx="12" cy="10.5" r="3.8" fill="#FFFFFF"/>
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
  onArrived?: () => void;
  userLat?: number;
  userLng?: number;
  userAreaLabel?: string;
  compact?: boolean;
  hideOtherPins?: boolean;
  animateTechnicianAlongRoute?: boolean;
  approximatePins?: boolean;
  isLoading?: boolean;
}

function applyBrowseAreaJitter(
  coords: { lat: number; lng: number },
  seed: string
): { lat: number; lng: number } {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const angle = ((Math.abs(hash) % 360) * Math.PI) / 180;
  // ~180m-220m area masking radius so exact technician residence is not disclosed
  const radiusDeg = 0.00165 + ((Math.abs(hash >> 4) % 40) / 100000);
  return {
    lat: coords.lat + Math.sin(angle) * radiusDeg,
    lng: coords.lng + Math.cos(angle) * radiusDeg,
  };
}

export default function InteractiveLeafletMap({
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
}: InteractiveLeafletMapProps) {
  const { locale, tr } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const selectedMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const hasInitialFitRef = useRef(false);
  const cameraTimerRef = useRef<number | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [fetchedRoute, setFetchedRoute] = useState<CachedRoute | null>(null);
  const [settledRouteKey, setSettledRouteKey] = useState<string>("");
  const [animProgress, setAnimProgress] = useState<{
    key: string;
    value: number;
  }>({ key: "", value: 0 });

  const onSelectTechRef = useRef(onSelectTech);
  const onRecenterRef = useRef(onRecenter);
  const onArrivedRef = useRef(onArrived);
  const arrivedFiredKeyRef = useRef<string>("");

  useEffect(() => {
    onSelectTechRef.current = onSelectTech;
    onRecenterRef.current = onRecenter;
    onArrivedRef.current = onArrived;
  }, [onSelectTech, onRecenter, onArrived]);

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
    const youPrefix = locale === "id" ? "Anda" : "You";
    if (userAreaLabel.includes("You") || userAreaLabel.includes("Anda")) {
      return userAreaLabel.slice(0, 22);
    }
    const shortArea = userAreaLabel.split(",")[0]?.trim() || "Kukusan";
    return `${youPrefix} · ${shortArea}`.slice(0, 22);
  }, [locale, userAreaLabel]);

  const resolvedEntries = useMemo(
    () =>
      technicians.map((tech, index) => {
        const raw = resolveTechCoords(tech, index);
        return {
          tech,
          coords: approximatePins ? applyBrowseAreaJitter(raw, tech.id) : raw,
        };
      }),
    [approximatePins, technicians]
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

  const selectedCoordsLat = selectedEntry?.coords.lat;
  const selectedCoordsLng = selectedEntry?.coords.lng;

  const straightDistanceKm =
    typeof selectedCoordsLat === "number" &&
    typeof selectedCoordsLng === "number"
      ? haversineKm(selectedCoordsLat, selectedCoordsLng, originLat, originLng)
      : 0;
  const suppressInterCityRoute = straightDistanceKm > MAX_LOCAL_ROUTE_KM;

  const currentRouteKey =
    !suppressInterCityRoute &&
    typeof selectedCoordsLat === "number" &&
    typeof selectedCoordsLng === "number"
      ? `${selectedCoordsLat.toFixed(5)},${selectedCoordsLng.toFixed(5)}->${originLat.toFixed(5)},${originLng.toFixed(5)}`
      : "";

  const fallbackRoute = useMemo<CachedRoute | null>(() => {
    if (
      typeof selectedCoordsLat !== "number" ||
      typeof selectedCoordsLng !== "number"
    ) {
      return null;
    }
    const straightKm = Math.max(
      0.1,
      Math.round(
        haversineKm(selectedCoordsLat, selectedCoordsLng, originLat, originLng) *
          10
      ) / 10
    );
    return {
      key: currentRouteKey,
      latLngs: [
        [selectedCoordsLat, selectedCoordsLng],
        [originLat, originLng],
      ],
      distanceKm: straightKm,
      durationMin: estimateFallbackEtaMin(straightKm),
    };
  }, [
    currentRouteKey,
    originLat,
    originLng,
    selectedCoordsLat,
    selectedCoordsLng,
  ]);

  const activeRoute: CachedRoute | null =
    fetchedRoute && fetchedRoute.key === currentRouteKey
      ? fetchedRoute
      : routeCache.get(currentRouteKey) ?? fallbackRoute;

  const progressRatio = animateTechnicianAlongRoute
    ? animProgress.key === currentRouteKey
      ? animProgress.value
      : 0
    : 0;

  const remainingDistanceKm = activeRoute
    ? Math.max(
        0,
        Math.round(activeRoute.distanceKm * (1 - progressRatio) * 10) / 10
      )
    : 0;

  const remainingEtaMin = activeRoute
    ? progressRatio >= 1
      ? 0
      : Math.max(1, Math.round(activeRoute.durationMin * (1 - progressRatio)))
    : 0;

  const isRouting =
    Boolean(currentRouteKey) &&
    !routeCache.get(currentRouteKey) &&
    settledRouteKey !== currentRouteKey;
  const showLoading = Boolean(isLoading) || isRouting;

  const fitBoundsToPoints = useCallback(
    (points: [number, number][], animate: boolean) => {
      const map = mapRef.current;
      if (!map || points.length === 0) return;

      if (cameraTimerRef.current !== null) {
        window.clearTimeout(cameraTimerRef.current);
        cameraTimerRef.current = null;
      }

      const paddingTopLeft: L.PointExpression = compact ? [28, 76] : [28, 88];
      const paddingBottomRight: L.PointExpression = compact
        ? [28, 40]
        : [28, 48];

      if (!animate) {
        map.stop();
        if (points.length === 1) {
          map.setView(points[0], 15, { animate: false });
          return;
        }
        map.fitBounds(L.latLngBounds(points), {
          paddingTopLeft,
          paddingBottomRight,
          maxZoom: 15,
          animate: false,
        });
        return;
      }

      cameraTimerRef.current = window.setTimeout(() => {
        cameraTimerRef.current = null;
        const currentMap = mapRef.current;
        if (!currentMap) return;
        currentMap.stop();
        if (points.length === 1) {
          currentMap.flyTo(points[0], 15, {
            duration: 0.55,
            easeLinearity: 0.25,
          });
          return;
        }
        currentMap.flyToBounds(L.latLngBounds(points), {
          paddingTopLeft,
          paddingBottomRight,
          maxZoom: 15,
          duration: 0.55,
          easeLinearity: 0.25,
        });
      }, 90);
    },
    [compact]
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
      if (cameraTimerRef.current !== null) {
        window.clearTimeout(cameraTimerRef.current);
        cameraTimerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markersLayerRef.current = null;
      selectedMarkerRef.current = null;
      routePolylineRef.current = null;
      hasInitialFitRef.current = false;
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
    selectedMarkerRef.current = null;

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
      const initialDist =
        typeof tech.distance_km === "number" && Number.isFinite(tech.distance_km)
          ? tech.distance_km
          : 0.8;
      const icon = L.divIcon({
        className: "tm-map-div-icon",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: isSelected
          ? buildSelectedTechMarkerHtml(tech.name, initialDist, null, locale)
          : buildOtherTechMarkerHtml(tech.name, initialDist),
      });

      const marker = L.marker([coords.lat, coords.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : 400,
        interactive: true,
      }).addTo(markersLayer);

      if (isSelected) {
        selectedMarkerRef.current = marker;
      }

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

    if (!hasInitialFitRef.current) {
      hasInitialFitRef.current = true;
      lastListKeyRef.current = listKey;
      lastSelectedKeyRef.current = selectedKey;
      const techPoints: [number, number][] = visibleEntries.map(
        (entry): [number, number] => [entry.coords.lat, entry.coords.lng]
      );
      const allPoints: [number, number][] = suppressInterCityRoute && techPoints.length > 0
        ? techPoints
        : [[originLat, originLng], ...techPoints];
      fitBoundsToPoints(allPoints, false);
    } else if (!isLoading && lastListKeyRef.current !== listKey) {
      lastListKeyRef.current = listKey;
      lastSelectedKeyRef.current = selectedKey;
      const techPoints: [number, number][] = visibleEntries.map(
        (entry): [number, number] => [entry.coords.lat, entry.coords.lng]
      );
      const allPoints: [number, number][] = suppressInterCityRoute && techPoints.length > 0
        ? techPoints
        : [[originLat, originLng], ...techPoints];
      fitBoundsToPoints(allPoints, true);
    } else if (
      !isLoading &&
      lastSelectedKeyRef.current !== selectedKey &&
      selectedEntry
    ) {
      lastSelectedKeyRef.current = selectedKey;
      fitBoundsToPoints(
        suppressInterCityRoute
          ? [[selectedEntry.coords.lat, selectedEntry.coords.lng]]
          : [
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
    isLoading,
    mapReady,
    originLat,
    originLng,
    selectedEntry,
    suppressInterCityRoute,
    visibleEntries,
  ]);

  // Fetch OSRM driving route + distance/duration (cached per coordinate pair)
  useEffect(() => {
    const routeLayer = routeLayerRef.current;
    if (!mapReady || !routeLayer) return;

    routeLayer.clearLayers();
    routePolylineRef.current = null;

    if (!currentRouteKey || !fallbackRoute) return;

    const cached = routeCache.get(currentRouteKey);
    const polyline = L.polyline(
      cached?.latLngs ?? fallbackRoute.latLngs,
      {
        color: "#E63E32",
        weight: 3,
        dashArray: "6 6",
        opacity: 0.9,
        lineCap: "round",
        lineJoin: "round",
        interactive: false,
      }
    ).addTo(routeLayer);
    routePolylineRef.current = polyline;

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
              distance?: number;
              duration?: number;
              geometry?: { coordinates?: Array<[number, number]> };
            }>;
          } | null
        ) => {
          if (!active || !json) return;
          const route = json.routes?.[0];
          const coords = route?.geometry?.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) return;

          const latLngs: [number, number][] = coords.map(([lng, lat]) => [
            lat,
            lng,
          ]);
          const distanceKm =
            typeof route?.distance === "number" && Number.isFinite(route.distance)
              ? Math.max(0.1, Math.round((route.distance / 1000) * 10) / 10)
              : fallbackRoute.distanceKm;
          const durationMin =
            typeof route?.duration === "number" && Number.isFinite(route.duration)
              ? Math.max(1, Math.round(route.duration / 60))
              : estimateFallbackEtaMin(distanceKm);

          const parsedRoute: CachedRoute = {
            key: currentRouteKey,
            latLngs,
            distanceKm,
            durationMin,
          };
          routeCache.set(currentRouteKey, parsedRoute);
          setFetchedRoute(parsedRoute);
          polyline.setLatLngs(latLngs);
        }
      )
      .catch(() => {
        // Keep straight fallback dashed line cleanly
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (active) {
          setSettledRouteKey(currentRouteKey);
        }
      });

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    currentRouteKey,
    fallbackRoute,
    mapReady,
    originLat,
    originLng,
    selectedCoordsLat,
    selectedCoordsLng,
  ]);

  // Smoothly advance live technician marker along OSRM road polyline (~12s total) once road route settles
  useEffect(() => {
    if (!animateTechnicianAlongRoute || !currentRouteKey || isRouting) return;

    const intervalId = window.setInterval(() => {
      setAnimProgress((prev) => {
        const currentVal = prev.key === currentRouteKey ? prev.value : 0;
        if (currentVal >= 1) return prev;
        const nextVal = Math.min(1, Number((currentVal + 0.02).toFixed(3)));
        return { key: currentRouteKey, value: nextVal };
      });
    }, 240);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [animateTechnicianAlongRoute, currentRouteKey, isRouting]);

  useEffect(() => {
    if (!animateTechnicianAlongRoute || !currentRouteKey) {
      arrivedFiredKeyRef.current = "";
      return;
    }
    if (progressRatio >= 1 && arrivedFiredKeyRef.current !== currentRouteKey) {
      arrivedFiredKeyRef.current = currentRouteKey;
      onArrivedRef.current?.();
    }
  }, [animateTechnicianAlongRoute, currentRouteKey, progressRatio]);

  // Reflect current OSRM route distance/ETA & animated technician coordinate on the active Leaflet marker/polyline
  useEffect(() => {
    const marker = selectedMarkerRef.current;
    const polyline = routePolylineRef.current;
    if (!mapReady || !marker || !selectedEntry || !activeRoute) return;

    const techName = selectedEntry.tech.name;

    if (animateTechnicianAlongRoute) {
      const { pos, remainingLatLngs } = interpolatePolyline(
        activeRoute.latLngs,
        progressRatio
      );
      marker.setLatLng(pos);
      polyline?.setLatLngs(remainingLatLngs);
      marker.setIcon(
        L.divIcon({
          className: "tm-map-div-icon",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: buildSelectedTechMarkerHtml(
            techName,
            remainingDistanceKm,
            remainingEtaMin,
            locale
          ),
        })
      );
    } else {
      marker.setLatLng([selectedEntry.coords.lat, selectedEntry.coords.lng]);
      polyline?.setLatLngs(activeRoute.latLngs);
      const displayDist =
        typeof selectedEntry.tech.distance_km === "number" &&
        Number.isFinite(selectedEntry.tech.distance_km)
          ? selectedEntry.tech.distance_km
          : activeRoute.distanceKm;
      marker.setIcon(
        L.divIcon({
          className: "tm-map-div-icon",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: buildSelectedTechMarkerHtml(
            techName,
            displayDist,
            activeRoute.durationMin,
            locale
          ),
        })
      );
    }
  }, [
    activeRoute,
    animateTechnicianAlongRoute,
    locale,
    mapReady,
    progressRatio,
    remainingDistanceKm,
    remainingEtaMin,
    selectedEntry,
  ]);

  function handleRecenterClick() {
    const techPoints: [number, number][] = visibleEntries.map(
      (entry): [number, number] => [entry.coords.lat, entry.coords.lng]
    );
    const points: [number, number][] = suppressInterCityRoute
      ? techPoints.length > 0
        ? techPoints
        : [[originLat, originLng]]
      : hideOtherPins
        ? selectedEntry
          ? [
              [originLat, originLng],
              [selectedEntry.coords.lat, selectedEntry.coords.lng],
            ]
          : [[originLat, originLng]]
        : [[originLat, originLng], ...techPoints];
    fitBoundsToPoints(points, true);
    onRecenterRef.current?.();
  }

  return (
    <div className="toolmate-leaflet-container relative h-full w-full select-none">
      {showLoading && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[1002] h-[2.5px] overflow-hidden bg-[#E63E32]/15"
        >
          <div className="h-full w-1/3 bg-[#E63E32] animate-map-loading" />
        </div>
      )}

      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="ToolMate interactive service area map"
      />

      {(showLoading || activeRoute || suppressInterCityRoute) && (
        <div
          className={`pointer-events-none absolute top-2.5 left-2.5 z-[1001] inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
            !showLoading && animateTechnicianAlongRoute && progressRatio >= 1
              ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
              : "border-[#E6E1DE] bg-white text-[#302421]"
          }`}
        >
          {showLoading && !(animateTechnicianAlongRoute && progressRatio >= 1) ? (
            <>
              <Loader2
                size={11}
                strokeWidth={2.25}
                className="shrink-0 animate-spin text-[#E63E32]"
              />
              <span>{isLoading ? tr("Updating map...", "Memperbarui peta...") : tr("Routing...", "Mencari rute...")}</span>
            </>
          ) : suppressInterCityRoute ? (
            <>
              <Navigation
                size={11}
                strokeWidth={2}
                className="shrink-0 text-[#E63E32]"
              />
              <span>{tr("Nearest service hub", "Pusat layanan terdekat")}</span>
            </>
          ) : (
            <>
              <Navigation
                size={11}
                strokeWidth={2}
                className={
                  animateTechnicianAlongRoute && progressRatio >= 1
                    ? "shrink-0 text-[#15803D]"
                    : "shrink-0 text-[#E63E32]"
                }
              />
              <span>
                {animateTechnicianAlongRoute
                  ? progressRatio >= 1
                    ? tr("Arrived · Preparing on-site quote...", "Tiba · Menyiapkan penawaran...")
                    : tr(
                        `En route · ~${remainingEtaMin} min by road`,
                        `Dalam perjalanan · ~${remainingEtaMin} mnt lewat jalan`
                      )
                  : approximatePins
                    ? tr("Approximate service area", "Perkiraan area layanan")
                    : tr(
                        `~${activeRoute?.durationMin ?? 0} min by road`,
                        `~${activeRoute?.durationMin ?? 0} mnt lewat jalan`
                      )}
              </span>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={handleRecenterClick}
        aria-label={tr("Recenter map", "Pusatkan peta")}
        title={tr("Recenter map", "Pusatkan peta")}
        className="absolute right-2.5 bottom-2.5 z-[1001] inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-2.5 text-[11.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
      >
        <Crosshair size={14} strokeWidth={1.75} />
        <span>{tr("Recenter", "Pusatkan")}</span>
      </button>
    </div>
  );
}
