import type { GeoCoords } from "@/lib/geo";

export const TECH_SERVICE_RADIUS_OPTIONS = [5, 10, 15, 25] as const;
export type TechServiceRadiusKm = (typeof TECH_SERVICE_RADIUS_OPTIONS)[number];

export const DEFAULT_TECH_RADIUS_KM: TechServiceRadiusKm = 10;
export const DEFAULT_PILOT_TECH_RADIUS_KM = 15;
export const TECH_BASE_OVERRIDES_STORAGE_KEY = "toolmate_tech_base_overrides_v1";

export interface TechnicianBaseLocation {
  areaLabel: string;
  privateBaseAddress: string;
  coords: GeoCoords;
  serviceRadiusKm: number;
  updatedAt?: string;
}

export function normalizeServiceRadiusKm(
  value: unknown,
  fallback: number = DEFAULT_TECH_RADIUS_KM
): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  const clamped = Math.max(1, Math.min(50, Math.round(num)));
  return clamped;
}

export function isWithinTechnicianRadius(
  distanceKm: number,
  technicianRadiusKm?: number | null
): boolean {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return false;
  const maxRadius = normalizeServiceRadiusKm(
    technicianRadiusKm,
    DEFAULT_PILOT_TECH_RADIUS_KM
  );
  return distanceKm <= maxRadius;
}

export function parseTechnicianBaseLocation(
  raw: unknown
): TechnicianBaseLocation | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const areaLabel =
    typeof rec.areaLabel === "string"
      ? rec.areaLabel.trim()
      : typeof rec.area_label === "string"
        ? rec.area_label.trim()
        : "";
  const privateBaseAddress =
    typeof rec.privateBaseAddress === "string"
      ? rec.privateBaseAddress.trim()
      : typeof rec.private_base_address === "string"
        ? rec.private_base_address.trim()
        : "";
  const coordsObj =
    rec.coords && typeof rec.coords === "object"
      ? (rec.coords as Record<string, unknown>)
      : rec;
  const lat = Number(coordsObj.lat);
  const lng = Number(coordsObj.lng);
  if (
    !areaLabel ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return {
    areaLabel,
    privateBaseAddress,
    coords: {
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
    },
    serviceRadiusKm: normalizeServiceRadiusKm(
      rec.serviceRadiusKm ?? rec.service_radius_km,
      DEFAULT_TECH_RADIUS_KM
    ),
    updatedAt:
      typeof rec.updatedAt === "string"
        ? rec.updatedAt
        : new Date().toISOString(),
  };
}

export function loadTechBaseOverrides(
  storage?: Pick<Storage, "getItem"> | null
): Record<string, TechnicianBaseLocation> {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return {};
  try {
    const raw = target.getItem(TECH_BASE_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, TechnicianBaseLocation> = {};
    for (const [techId, val] of Object.entries(parsed)) {
      const clean = parseTechnicianBaseLocation(val);
      if (clean) out[techId] = clean;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveTechBaseOverride(
  techId: string,
  base: TechnicianBaseLocation,
  storage?: Pick<Storage, "getItem" | "setItem"> | null
): Record<string, TechnicianBaseLocation> {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  const current = loadTechBaseOverrides(target);
  const next: Record<string, TechnicianBaseLocation> = {
    ...current,
    [techId]: {
      ...base,
      updatedAt: new Date().toISOString(),
    },
  };
  if (target) {
    try {
      target.setItem(TECH_BASE_OVERRIDES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}
