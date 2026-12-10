import type { GeoCoords } from "@/lib/geo";

export const SAVED_HOME_STORAGE_KEY = "toolmate_saved_home_location_v1";

export interface SavedHomeLocation {
  area: string;
  address: string;
  coords: GeoCoords;
  updatedAt: string;
}

export interface BasicLocationValue {
  area: string;
  address: string;
  coords?: GeoCoords;
}

export function parseSavedHomeLocation(raw: unknown): SavedHomeLocation | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const area = typeof record.area === "string" ? record.area.trim() : "";
  const address =
    typeof record.address === "string" ? record.address.trim() : "";
  const coordsObj =
    record.coords && typeof record.coords === "object"
      ? (record.coords as Record<string, unknown>)
      : null;

  const lat = coordsObj ? Number(coordsObj.lat) : Number.NaN;
  const lng = coordsObj ? Number(coordsObj.lng) : Number.NaN;

  if (
    !area ||
    !address ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  const updatedAt =
    typeof record.updatedAt === "string" && record.updatedAt.trim()
      ? record.updatedAt.trim()
      : new Date().toISOString();

  return {
    area,
    address,
    coords: {
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
    },
    updatedAt,
  };
}

export function createSavedHomeLocation(
  input: BasicLocationValue,
  fallbackCoords: GeoCoords
): SavedHomeLocation {
  const coords = input.coords ?? fallbackCoords;
  return {
    area: input.area.trim(),
    address: input.address.trim(),
    coords: {
      lat: Number(coords.lat.toFixed(5)),
      lng: Number(coords.lng.toFixed(5)),
    },
    updatedAt: new Date().toISOString(),
  };
}

function getDefaultStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSavedHomeLocation(
  storage?: Pick<Storage, "getItem"> | null
): SavedHomeLocation | null {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return null;
  try {
    const raw = target.getItem(SAVED_HOME_STORAGE_KEY);
    if (!raw) return null;
    return parseSavedHomeLocation(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveHomeLocationToStorage(
  loc: SavedHomeLocation,
  storage?: Pick<Storage, "setItem"> | null
): SavedHomeLocation {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (target) {
    try {
      target.setItem(SAVED_HOME_STORAGE_KEY, JSON.stringify(loc));
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }
  return loc;
}

export function clearHomeLocationFromStorage(
  storage?: Pick<Storage, "removeItem"> | null
): void {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return;
  try {
    target.removeItem(SAVED_HOME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Resolves initial active user location when hydrating:
 * 1) Persisted temporary order location (if user already customized order session)
 * 2) Saved Home Location (if configured by user)
 * 3) Fallback pilot location (Kukusan, Depok)
 */
export function resolveInitialUserLocation<T extends BasicLocationValue>({
  persistedOrderLocation,
  savedHomeLocation,
  fallbackLocation,
}: {
  persistedOrderLocation?: T | null;
  savedHomeLocation?: SavedHomeLocation | null;
  fallbackLocation: T;
}): T {
  if (persistedOrderLocation?.area && persistedOrderLocation?.address) {
    return persistedOrderLocation;
  }
  if (savedHomeLocation) {
    return {
      area: savedHomeLocation.area,
      address: savedHomeLocation.address,
      coords: { ...savedHomeLocation.coords },
    } as T;
  }
  return fallbackLocation;
}
