export interface GeoCoords {
  lat: number;
  lng: number;
}

export const DEPOK_PILOT_CENTER: GeoCoords = {
  lat: -6.3645,
  lng: 106.824,
};

export const DEPOK_PILOT_LOCATION = {
  area: "Kukusan, Depok",
  address: "Jl. Kukusan Raya No. 18, Beji, Depok",
  coords: DEPOK_PILOT_CENTER,
};

const EARTH_RADIUS_METERS = 6371000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return haversineMeters(lat1, lng1, lat2, lng2) / 1000;
}

export function isOutsideDepokPilotCoords(coords?: GeoCoords | null): boolean {
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) {
    return false;
  }
  return (
    haversineKm(
      coords.lat,
      coords.lng,
      DEPOK_PILOT_CENTER.lat,
      DEPOK_PILOT_CENTER.lng
    ) > 15
  );
}

/**
 * Accepts `{ lat, lng }` objects as well as GeoJSON Point `{ type: "Point", coordinates: [lng, lat] }`.
 */
export function parseGeoLocation(loc: unknown): GeoCoords | null {
  if (!loc || typeof loc !== "object") return null;
  const record = loc as Record<string, unknown>;

  if (
    typeof record.lat === "number" &&
    typeof record.lng === "number" &&
    Number.isFinite(record.lat) &&
    Number.isFinite(record.lng)
  ) {
    return { lat: record.lat, lng: record.lng };
  }

  if (Array.isArray(record.coordinates) && record.coordinates.length >= 2) {
    const [lng, lat] = record.coordinates;
    if (
      typeof lat === "number" &&
      typeof lng === "number" &&
      Number.isFinite(lat) &&
      Number.isFinite(lng)
    ) {
      return { lat, lng };
    }
  }

  return null;
}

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

export async function reverseGeocodeNominatim(
  lat: number,
  lng: number
): Promise<{ area: string; address: string }> {
  const fallbackCoordLabel = `Current GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  let data: NominatimResponse | null = null;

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
      data = (await res.json()) as NominatimResponse;
    }
  } catch {
    // Fallback cleanly if Nominatim fails or times out
  } finally {
    window.clearTimeout(timerId);
  }

  const addr = data?.address;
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
