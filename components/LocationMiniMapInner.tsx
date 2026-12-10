"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface LocationMiniMapInnerProps {
  lat: number;
  lng: number;
  isLiveGps?: boolean;
  interactive?: boolean;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
}

function buildPinHtml(isLiveGps: boolean, interactive: boolean): string {
  const color = isLiveGps ? "#15803D" : "#E63E32";
  const ring = isLiveGps
    ? "rgba(21, 128, 61, 0.24)"
    : "rgba(230, 62, 50, 0.24)";
  const size = interactive ? 18 : 14;
  const ringSize = interactive ? 34 : 28;
  return `
    <div style="position:relative;width:0;height:0;cursor:${interactive ? "grab" : "default"};">
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:${ringSize}px;height:${ringSize}px;border-radius:9999px;background:${ring};"></div>
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.28);"></div>
    </div>
  `;
}

function roundCoord(val: number): number {
  return Number(val.toFixed(5));
}

export default function LocationMiniMapInner({
  lat,
  lng,
  isLiveGps = false,
  interactive = false,
  onPickCoords,
}: LocationMiniMapInnerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickCoordsRef = useRef(onPickCoords);
  const lastPickedRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    onPickCoordsRef.current = onPickCoords;
  }, [onPickCoords]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 15,
      zoomControl: interactive,
      attributionControl: false,
      dragging: interactive,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: interactive,
      touchZoom: interactive,
    });

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        maxNativeZoom: 18,
        maxZoom: 19,
      }
    ).addTo(map);

    const icon = L.divIcon({
      className: "tm-map-div-icon",
      html: buildPinHtml(isLiveGps, interactive),
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    const marker = L.marker([lat, lng], {
      icon,
      interactive,
      draggable: interactive,
    }).addTo(map);

    if (interactive) {
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        const next = { lat: roundCoord(pos.lat), lng: roundCoord(pos.lng) };
        lastPickedRef.current = next;
        onPickCoordsRef.current?.(next);
      });

      map.on("click", (ev: L.LeafletMouseEvent) => {
        const next = {
          lat: roundCoord(ev.latlng.lat),
          lng: roundCoord(ev.latlng.lng),
        };
        marker.setLatLng([next.lat, next.lng]);
        lastPickedRef.current = next;
        onPickCoordsRef.current?.(next);
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize map once; coordinate and pin updates are synced in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const lastPicked = lastPickedRef.current;
    const isSamePicked =
      lastPicked &&
      Math.abs(lastPicked.lat - lat) < 0.00001 &&
      Math.abs(lastPicked.lng - lng) < 0.00001;

    marker.setLatLng([lat, lng]);
    marker.setIcon(
      L.divIcon({
        className: "tm-map-div-icon",
        html: buildPinHtml(isLiveGps, interactive),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      })
    );

    if (isSamePicked) {
      map.panTo([lat, lng], { animate: true, duration: 0.25 });
    } else {
      map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: false });
    }
  }, [lat, lng, isLiveGps, interactive]);

  return (
    <div
      ref={containerRef}
      data-testid="location-mini-map"
      className={`toolmate-leaflet-container h-full w-full ${
        interactive ? "cursor-crosshair" : ""
      }`}
    />
  );
}
