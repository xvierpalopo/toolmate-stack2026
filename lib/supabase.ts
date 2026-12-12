import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  ApiError,
  ApiSuccess,
  BookingStatus,
  TradeCategory,
} from "@/types/database";

// Fallback keeps build-time module evaluation safe before .env.local is populated.
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

/** Anon browser client for client components and public reads. */
export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey
);

/** Server-only admin client using SUPABASE_SERVICE_ROLE_KEY (bypasses RLS). */
export function createSupabaseAdmin(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "createSupabaseAdmin() must only be called on the server."
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/** Default origin coordinates: Kukusan, Depok. */
export const DEFAULT_ORIGIN = {
  lat: -6.3645,
  lng: 106.824,
} as const;

export const INSPECTION_FEE_IDR = 35000;

export const VALID_TRADE_CATEGORIES: readonly TradeCategory[] = [
  "ac",
  "plumbing",
  "electrical",
];

/** Booking statuses that lock a technician's time slot against double-booking. */
export const ACTIVE_BOOKING_STATUSES: readonly BookingStatus[] = [
  "WAITING_TECH",
  "ACCEPTED",
  "QUOTE_SENT",
  "IN_PROGRESS",
  "DECLINED_PENDING_REPORT",
  "HANDOVER_REVIEW",
  "PENDING_CONFIRMATION",
  "DISPUTED",
  "UNDER_CS_REVIEW",
];

/** Legacy lowercase active statuses handled defensively prior to DB migration. */
export const LEGACY_ACTIVE_BOOKING_STATUSES: readonly string[] = [
  "pending",
  "accepted",
  "in_progress",
];

export function apiOk<T>(
  data: T,
  status = 200,
  extra?: Record<string, unknown>
): Response {
  const payload: ApiSuccess<T> & Record<string, unknown> = {
    ok: true,
    data,
    ...(extra ?? {}),
  };
  return Response.json(payload, { status });
}

export function apiError(
  error: string,
  code: string,
  status: number
): Response {
  const payload: ApiError = {
    ok: false,
    error,
    code,
  };
  return Response.json(payload, { status });
}

export function isValidTradeCategory(value: string): value is TradeCategory {
  return (VALID_TRADE_CATEGORIES as readonly string[]).includes(value);
}

/** Haversine great-circle distance in kilometers, rounded to 2 decimals. */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 100) / 100;
}

/**
 * Parses PostGIS geography(Point, 4326) returned by Supabase/PostgREST
 * as GeoJSON, WKT (`POINT(lng lat)`), or EWKB hex string.
 */
export function parsePostgisPoint(
  location: unknown
): { lat: number; lng: number } | null {
  if (!location) return null;

  if (
    typeof location === "object" &&
    location !== null &&
    "coordinates" in location &&
    Array.isArray((location as { coordinates: unknown }).coordinates)
  ) {
    const coords = (location as { coordinates: unknown[] }).coordinates;
    if (coords.length >= 2) {
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
  }

  if (typeof location === "string") {
    const trimmed = location.trim();

    const wktMatch = trimmed.match(
      /POINT\s*\(\s*([-+]?\d+(?:\.\d+)?)\s+([-+]?\d+(?:\.\d+)?)\s*\)/i
    );
    if (wktMatch) {
      const lng = Number(wktMatch[1]);
      const lat = Number(wktMatch[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }

    if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length >= 42) {
      try {
        const buf = Buffer.from(trimmed, "hex");
        const littleEndian = buf.readUInt8(0) === 1;
        const wkbType = littleEndian ? buf.readUInt32LE(1) : buf.readUInt32BE(1);
        const hasSrid = (wkbType & 0x20000000) !== 0;
        const offset = hasSrid ? 9 : 5;
        if (buf.length >= offset + 16) {
          const lng = littleEndian
            ? buf.readDoubleLE(offset)
            : buf.readDoubleBE(offset);
          const lat = littleEndian
            ? buf.readDoubleLE(offset + 8)
            : buf.readDoubleBE(offset + 8);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return { lat, lng };
          }
        }
      } catch {
        return null;
      }
    }
  }

  return null;
}

const wibTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

export function formatSlotRangeWib(slotStart: string, slotEnd: string): string {
  const startDate = new Date(slotStart);
  const endDate = new Date(slotEnd);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return `${slotStart} – ${slotEnd}`;
  }
  return `${wibTimeFormatter.format(startDate)} – ${wibTimeFormatter.format(endDate)}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const BOOKING_EXPIRY_MINUTES = 15;
export const AUTO_RELEASE_HOURS = 48;
export const TRAVEL_BUFFER_MINUTES = 30;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export async function parseJsonBody<
  T extends Record<string, unknown> = Record<string, unknown>,
>(request: Request): Promise<T | null> {
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function isPgUniqueViolation(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  return (
    error.code === "23505" ||
    Boolean(error.message && error.message.includes("duplicate key value"))
  );
}

/**
 * Checks whether two time intervals overlap when expanded by `bufferMinutes`
 * on each side (enforces technician travel buffer between consecutive jobs).
 */
export function isIntervalOverlapWithBuffer(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
  bufferMinutes: number
): boolean {
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();
  if (
    Number.isNaN(aStart) ||
    Number.isNaN(aEnd) ||
    Number.isNaN(bStart) ||
    Number.isNaN(bEnd)
  ) {
    return false;
  }
  const bufferMs = Math.max(0, bufferMinutes) * 60 * 1000;
  return aStart < bEnd + bufferMs && bStart < aEnd + bufferMs;
}

/**
 * Computes ISO UTC timestamps corresponding to tomorrow's `startHour:00` and
 * `endHour:00` in Asia/Jakarta (UTC+7), matching `supabase/seed.sql`.
 */
export function buildTomorrowWibSlotWindow(
  startHour: number,
  endHour: number
): { slot_start: string; slot_end: string } {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const nowWib = new Date(Date.now() + wibOffsetMs);
  const year = nowWib.getUTCFullYear();
  const month = nowWib.getUTCMonth();
  const day = nowWib.getUTCDate() + 1;

  const startUtcMs = Date.UTC(year, month, day, startHour, 0, 0, 0) - wibOffsetMs;
  const endUtcMs = Date.UTC(year, month, day, endHour, 0, 0, 0) - wibOffsetMs;

  return {
    slot_start: new Date(startUtcMs).toISOString(),
    slot_end: new Date(endUtcMs).toISOString(),
  };
}
