import {
  ACTIVE_BOOKING_STATUSES,
  DEFAULT_ORIGIN,
  LEGACY_ACTIVE_BOOKING_STATUSES,
  apiError,
  apiOk,
  createSupabaseAdmin,
  formatSlotRangeWib,
  getInitials,
  haversineKm,
  isValidTradeCategory,
  parsePostgisPoint,
} from "@/lib/supabase";
import { resolveTechnicianVerification } from "@/lib/technicianTrust";
import { SERVICE_RADIUS_KM, inferHubNameFromArea } from "@/lib/geo";
import type {
  AvailabilitySlot,
  TechnicianDirectoryRecord,
  TechnicianSlotView,
  TradeCategory,
  VerificationProfile,
} from "@/types/database";

interface RawTechnicianRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  trade_category: TradeCategory;
  is_verified: boolean;
  verification_tier?: number | null;
  verification_profile?: VerificationProfile | null;
  rating: number | string;
  base_inspection_fee: number;
  specialty?: string | null;
  area?: string | null;
  jobs_count?: number | null;
  weekly_hours?: string | null;
  map_pin_x?: number | null;
  map_pin_y?: number | null;
  lat?: number | null;
  lng?: number | null;
  distance_km?: number | null;
  location?: unknown;
}

const DEFAULT_SPECIALTY_BY_CATEGORY: Record<TradeCategory, string> = {
  ac: "AC Specialist",
  plumbing: "Plumbing Specialist",
  electrical: "Electrical Specialist",
};

function parseCoordinates(url: URL): { lat: number; lng: number } | Response {
  const latRaw = url.searchParams.get("lat");
  const lngRaw = url.searchParams.get("lng");

  if (latRaw === null && lngRaw === null) {
    return { lat: DEFAULT_ORIGIN.lat, lng: DEFAULT_ORIGIN.lng };
  }

  if (!latRaw || !lngRaw) {
    return apiError(
      "Both lat and lng query parameters must be provided together.",
      "INVALID_COORDINATES",
      400
    );
  }

  const lat = Number(latRaw);
  const lng = Number(lngRaw);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return apiError(
      "Invalid lat/lng coordinates. Expected valid decimal latitude and longitude.",
      "INVALID_COORDINATES",
      400
    );
  }

  return { lat, lng };
}

async function fetchTechniciansWithFallback(
  originLat: number,
  originLng: number,
  category: TradeCategory | null
): Promise<RawTechnicianRow[]> {
  const admin = createSupabaseAdmin();

  // 1. Primary path: PostGIS ST_Distance RPC on `profiles` + `technicians`
  const rpcRes = await admin.rpc("get_technicians_nearby", {
    p_lat: originLat,
    p_lng: originLng,
    p_category: category,
  });

  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    return rpcRes.data as RawTechnicianRow[];
  }

  // 2. Fallback path: direct table join (`profiles`, or `users` if migration not run yet)
  const buildTableQuery = (userTable: "profiles" | "users") => {
    let q = admin
      .from("technicians")
      .select(`*, ${userTable}!inner(id, full_name, email, phone)`);
    if (category) {
      q = q.eq("trade_category", category);
    }
    return q;
  };

  let joinTable: "profiles" | "users" = "profiles";
  let tableRes = await buildTableQuery("profiles");

  if (tableRes.error) {
    joinTable = "users";
    tableRes = await buildTableQuery("users");
  }

  if (tableRes.error || !Array.isArray(tableRes.data)) {
    throw new Error(
      tableRes.error?.message || "Unable to query technicians table."
    );
  }

  return tableRes.data.map((row) => {
    const record = row as Record<string, unknown>;
    const userRel = record[joinTable] as
      | { id: string; full_name: string; email: string; phone: string | null }
      | undefined;
    const coords = parsePostgisPoint(record.location);
    const distanceKm = coords
      ? haversineKm(originLat, originLng, coords.lat, coords.lng)
      : 999;

    return {
      id: String(record.id),
      user_id: String(record.user_id),
      full_name: userRel?.full_name || "Technician",
      email: userRel?.email || "",
      phone: userRel?.phone ?? null,
      trade_category: record.trade_category as TradeCategory,
      is_verified: Boolean(record.is_verified),
      verification_tier:
        typeof record.verification_tier === "number"
          ? record.verification_tier
          : null,
      verification_profile:
        (record.verification_profile as VerificationProfile | null) ?? null,
      rating: Number(record.rating ?? 5),
      base_inspection_fee: Number(record.base_inspection_fee ?? 35000),
      specialty: (record.specialty as string | null) ?? null,
      area: (record.area as string | null) ?? null,
      jobs_count:
        typeof record.jobs_count === "number" ? record.jobs_count : null,
      weekly_hours: (record.weekly_hours as string | null) ?? null,
      map_pin_x:
        typeof record.map_pin_x === "number" ? record.map_pin_x : null,
      map_pin_y:
        typeof record.map_pin_y === "number" ? record.map_pin_y : null,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      distance_km: distanceKm,
    };
  });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const categoryParam = url.searchParams.get("category")?.trim() || null;

    if (categoryParam && !isValidTradeCategory(categoryParam)) {
      return apiError(
        "Invalid category filter. Must be one of: ac, plumbing, electrical.",
        "INVALID_CATEGORY",
        400
      );
    }

    const coordsOrError = parseCoordinates(url);
    if (coordsOrError instanceof Response) {
      return coordsOrError;
    }

    const category = categoryParam as TradeCategory | null;
    const scopeParam = url.searchParams.get("scope")?.trim() || "nearby";
    const rows = await fetchTechniciansWithFallback(
      coordsOrError.lat,
      coordsOrError.lng,
      category
    );

    if (rows.length === 0) {
      return apiOk<TechnicianDirectoryRecord[]>([], 200, {
        technicians: [],
        meta: {
          service_radius_km: SERVICE_RADIUS_KM,
          out_of_service_area: false,
          nearest_hub: "Depok",
          total_all_regions: 0,
        },
      });
    }

    const admin = createSupabaseAdmin();
    const techIds = rows.map((r) => r.id);

    const { data: slotRows, error: slotErr } = await admin
      .from("availability_slots")
      .select(
        "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
      )
      .in("technician_id", techIds)
      .order("slot_start", { ascending: true });

    if (slotErr) {
      return apiError(
        "Failed to load technician availability slots.",
        "SLOTS_QUERY_FAILED",
        500
      );
    }

    const typedSlots = (slotRows ?? []) as AvailabilitySlot[];
    const slotIds = typedSlots.map((s) => s.id);
    const activeSlotIds = new Set<string>();

    if (slotIds.length > 0) {
      const { data: activeBookings, error: bookingsErr } = await admin
        .from("bookings")
        .select("slot_id")
        .in("slot_id", slotIds)
        .in("status", [
          ...ACTIVE_BOOKING_STATUSES,
          ...LEGACY_ACTIVE_BOOKING_STATUSES,
        ]);

      if (bookingsErr) {
        return apiError(
          "Failed to verify active slot bookings.",
          "BOOKINGS_QUERY_FAILED",
          500
        );
      }

      for (const booking of activeBookings ?? []) {
        if (booking.slot_id) {
          activeSlotIds.add(String(booking.slot_id));
        }
      }
    }

    const slotsByTech = new Map<string, TechnicianSlotView[]>();
    for (const slot of typedSlots) {
      const hasActiveBooking = activeSlotIds.has(slot.id);
      const isLocked = Boolean(slot.is_locked);
      const view: TechnicianSlotView = {
        id: slot.id,
        technician_id: slot.technician_id,
        label: formatSlotRangeWib(slot.slot_start, slot.slot_end),
        slot_start: slot.slot_start,
        slot_end: slot.slot_end,
        is_locked: isLocked,
        has_active_booking: hasActiveBooking,
        is_available: !isLocked && !hasActiveBooking,
        travel_buffer_minutes: Number(slot.travel_buffer_minutes ?? 30),
      };

      const existing = slotsByTech.get(slot.technician_id);
      if (existing) {
        existing.push(view);
      } else {
        slotsByTech.set(slot.technician_id, [view]);
      }
    }

    const technicians: TechnicianDirectoryRecord[] = rows
      .map((row) => {
        const rating = Number(row.rating ?? 5);
        const distanceKm =
          typeof row.distance_km === "number" && Number.isFinite(row.distance_km)
            ? Math.round(row.distance_km * 100) / 100
            : 999;

        const location =
          typeof row.lat === "number" && typeof row.lng === "number"
            ? { lat: row.lat, lng: row.lng }
            : null;

        const techSlots = (slotsByTech.get(row.id) ?? []).sort(
          (a, b) =>
            new Date(a.slot_start).getTime() - new Date(b.slot_start).getTime()
        );

        const trust = resolveTechnicianVerification(
          row.id,
          row.verification_tier,
          row.verification_profile,
          row.area,
          row.jobs_count
        );

        return {
          id: row.id,
          user_id: row.user_id,
          name: row.full_name,
          full_name: row.full_name,
          initials: getInitials(row.full_name),
          email: row.email,
          phone: row.phone ?? null,
          trade_category: row.trade_category,
          specialty:
            row.specialty || DEFAULT_SPECIALTY_BY_CATEGORY[row.trade_category],
          is_verified: Boolean(row.is_verified),
          verification_tier: trust.verification_tier,
          verification_profile: trust.verification_profile,
          rating,
          jobs_count: Number(row.jobs_count ?? 0),
          distance_km: distanceKm,
          area: row.area || "Depok",
          base_inspection_fee: Number(row.base_inspection_fee ?? 35000),
          inspection_fee: Number(row.base_inspection_fee ?? 35000),
          weekly_hours: row.weekly_hours || "Mon–Sat · 08:00 – 18:00",
          map_pin: {
            x: Number(row.map_pin_x ?? 175),
            y: Number(row.map_pin_y ?? 120),
          },
          location,
          slots: techSlots,
        };
      })
      .sort((a, b) => {
        if (a.distance_km !== b.distance_km) {
          return a.distance_km - b.distance_km;
        }
        return b.rating - a.rating;
      });

    if (scopeParam === "all") {
      return apiOk(technicians, 200, {
        technicians,
        meta: {
          service_radius_km: SERVICE_RADIUS_KM,
          out_of_service_area: false,
          nearest_hub: inferHubNameFromArea(
            technicians[0]?.area,
            technicians[0]?.location
          ),
          total_all_regions: technicians.length,
        },
      });
    }

    const localTechs = technicians.filter(
      (t) => t.distance_km <= SERVICE_RADIUS_KM
    );

    if (localTechs.length > 0) {
      return apiOk(localTechs, 200, {
        technicians: localTechs,
        meta: {
          service_radius_km: SERVICE_RADIUS_KM,
          out_of_service_area: false,
          nearest_hub: inferHubNameFromArea(
            localTechs[0].area,
            localTechs[0].location
          ),
          total_all_regions: technicians.length,
        },
      });
    }

    // User is far outside all active service hubs (e.g. outside Java):
    // Return only the closest service hub cluster cleanly.
    const closest = technicians[0];
    const hubTechs = closest?.location
      ? technicians.filter(
          (t) =>
            t.location &&
            haversineKm(
              closest.location!.lat,
              closest.location!.lng,
              t.location.lat,
              t.location.lng
            ) <= SERVICE_RADIUS_KM
        )
      : technicians.slice(0, 6);

    const finalHubTechs = hubTechs.length > 0 ? hubTechs : [closest];
    return apiOk(finalHubTechs, 200, {
      technicians: finalHubTechs,
      meta: {
        service_radius_km: SERVICE_RADIUS_KM,
        out_of_service_area: true,
        nearest_hub: inferHubNameFromArea(closest?.area, closest?.location),
        total_all_regions: technicians.length,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load technicians.";
    return apiError(message, "TECHNICIANS_FETCH_FAILED", 500);
  }
}
