"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface LocationMiniMapInnerProps {
  lat: number;
  lng: number;
  isLiveGps?: boolean;
}

function buildPinHtml(isLiveGps: boolean): string {
  const color = isLiveGps ? "#15803D" : "#E63E32";
  const ring = isLiveGps
    ? "rgba(21, 128, 61, 0.22)"
    : "rgba(230, 62, 50, 0.22)";
  return `
    <div style="position:relative;width:0;height:0;">
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:28px;height:28px;border-radius:9999px;background:${ring};"></div>
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:14px;height:14px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;"></div>
    </div>
  `;
}

export default function LocationMiniMapInner({
  lat,
  lng,
  isLiveGps = false,
}: LocationMiniMapInnerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 15,
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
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
      html: buildPinHtml(isLiveGps),
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    const marker = L.marker([lat, lng], { icon, interactive: false }).addTo(
      map
    );

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize map once; coordinate and pin updates are synced in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    map.setView([lat, lng], 15, { animate: false });
    marker.setLatLng([lat, lng]);
    marker.setIcon(
      L.divIcon({
        className: "tm-map-div-icon",
        html: buildPinHtml(isLiveGps),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      })
    );
  }, [lat, lng, isLiveGps]);

  return (
    <div
      ref={containerRef}
      className="toolmate-leaflet-container h-full w-full"
    />
  );
}
