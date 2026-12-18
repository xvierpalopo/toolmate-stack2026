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
  isValidUuid,
  parseJsonBody,
  parsePostgisPoint,
} from "@/lib/supabase";
import {
  assertAnonymousTechnicianPilotScope,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import { isPilotProfileId, isPilotTechnicianId } from "@/lib/demoPilot";
import { resolveAcceptsOnlineConsult } from "@/lib/consultDefaults";
import {
  deduplicateAvailabilitySlots,
  ensureUpcomingSlotsForTechnician,
  extractDayOverrides,
  getNextWibDates,
  getStartOfTodayWibIso,
  getWibBlockKeyFromIso,
  getWibDateKey,
  isRealAuthenticatedUser,
  isSlotPassedWib,
  resolveWorkingHoursConfig,
  type WorkingHoursConfig,
} from "@/lib/scheduleConfig";
import { resolveTechnicianVerification } from "@/lib/technicianTrust";
import { resolveTechnicianExperienceYears } from "@/lib/technicianExperience";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import { computeTechnicianReviewSummary } from "@/lib/technicianReviews";
import {
  DEFAULT_PILOT_TECH_RADIUS_KM,
  isWithinTechnicianRadius,
  normalizeServiceRadiusKm,
} from "@/lib/technicianLocation";
import { SERVICE_RADIUS_KM, inferHubNameFromArea } from "@/lib/geo";
import type {
  AvailabilitySlot,
  DynamicCustomerReview,
  EscrowTransaction,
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
  avatar_url?: string | null;
  service_radius_km?: number | null;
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
    return (rpcRes.data as RawTechnicianRow[]).filter((row) =>
      Boolean(row.is_verified)
    );
  }

  // 2. Fallback path: direct table join (`profiles`, or `users` if migration not run yet)
  const buildTableQuery = (userTable: "profiles" | "users") => {
    let q = admin
      .from("technicians")
      .select(`*, ${userTable}!inner(id, full_name, email, phone)`)
      .eq("is_verified", true);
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
      avatar_url:
        typeof record.avatar_url === "string" ? record.avatar_url : null,
      service_radius_km:
        typeof record.service_radius_km === "number"
          ? record.service_radius_km
          : null,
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
    const rawRows = await fetchTechniciansWithFallback(
      coordsOrError.lat,
      coordsOrError.lng,
      category
    );
    const rows = rawRows.filter((row) => Boolean(row.is_verified));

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
    const auth = await resolveOptionalAuth(request, admin);
    const realMode = auth.user ? isRealAuthenticatedUser(auth.user) : false;

    const daysParam = Number(url.searchParams.get("days") || 7);
    const windowDays = Number.isFinite(daysParam)
      ? Math.min(Math.max(Math.trunc(daysParam), 1), 14)
      : 7;
    const now = new Date();
    const dates = getNextWibDates(windowDays, now);
    const todayDateKey = dates[0]?.dateKey ?? getWibDateKey(now);
    const windowDateSet = new Set(dates.map((d) => d.dateKey));

    const techIds = rows.map((r) => r.id);
    const startOfTodayWib = getStartOfTodayWibIso(now);

    const { data: slotRows, error: slotErr } = await admin
      .from("availability_slots")
      .select(
        "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
      )
      .in("technician_id", techIds)
      .gte("slot_start", startOfTodayWib)
      .order("slot_start", { ascending: true });

    if (slotErr) {
      return apiError(
        "Failed to load technician availability slots.",
        "SLOTS_QUERY_FAILED",
        500
      );
    }

    const activeSlotIds = new Set<string>();
    const rawSlotRows = (slotRows ?? []) as AvailabilitySlot[];

    if (rawSlotRows.length > 0 && techIds.length > 0) {
      const rawSlotIdSet = new Set(rawSlotRows.map((s) => s.id));
      const { data: activeBookings, error: bookingsErr } = await admin
        .from("bookings")
        .select("slot_id")
        .in("technician_id", techIds)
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
        if (booking.slot_id && rawSlotIdSet.has(String(booking.slot_id))) {
          activeSlotIds.add(String(booking.slot_id));
        }
      }
    }

    const rawSlotsByTech = new Map<string, AvailabilitySlot[]>();
    for (const s of rawSlotRows) {
      const list = rawSlotsByTech.get(s.technician_id) ?? [];
      list.push(s);
      rawSlotsByTech.set(s.technician_id, list);
    }

    const workingHoursByTech = new Map<string, WorkingHoursConfig>();
    const materializedSlotsAll: AvailabilitySlot[] = [];

    for (const row of rows) {
      const wh = resolveWorkingHoursConfig(row.id, row.verification_profile);
      workingHoursByTech.set(row.id, wh);
      const existingForTech = deduplicateAvailabilitySlots(
        rawSlotsByTech.get(row.id) ?? [],
        { technicianIdFallback: row.id, activeSlotIds }
      );
      if (Boolean(row.is_verified)) {
        const materialized = await ensureUpcomingSlotsForTechnician({
          admin,
          technicianId: row.id,
          workingHours: wh,
          dayOverrides: extractDayOverrides(row.verification_profile),
          existingSlots: existingForTech,
          activeSlotIds,
          days: windowDays,
          now,
        });
        materializedSlotsAll.push(...materialized);
      } else {
        materializedSlotsAll.push(...existingForTech);
      }
    }

    const typedSlots = deduplicateAvailabilitySlots(materializedSlotsAll, {
      activeSlotIds,
    });

    type ExtendedSlotView = TechnicianSlotView & {
      date_key: string;
      block_key: string;
      is_passed: boolean;
    };

    const slotsByTech = new Map<string, ExtendedSlotView[]>();
    for (const slot of typedSlots) {
      const dateKey = getWibDateKey(slot.slot_start);
      const blockKey = getWibBlockKeyFromIso(slot.slot_start, slot.slot_end);
      const hasActiveBooking = activeSlotIds.has(slot.id);
      const isLocked = Boolean(slot.is_locked);
      const isPassed = isSlotPassedWib(slot.slot_start, now, 30);

      const view: ExtendedSlotView = {
        id: slot.id,
        technician_id: slot.technician_id,
        date_key: dateKey,
        block_key: blockKey,
        label: formatSlotRangeWib(slot.slot_start, slot.slot_end),
        slot_start: slot.slot_start,
        slot_end: slot.slot_end,
        is_locked: isLocked,
        has_active_booking: hasActiveBooking,
        is_passed: isPassed,
        is_available:
          !isLocked && !hasActiveBooking && (!realMode || !isPassed),
        travel_buffer_minutes: Number(slot.travel_buffer_minutes ?? 30),
      };

      const existing = slotsByTech.get(slot.technician_id);
      if (existing) {
        existing.push(view);
      } else {
        slotsByTech.set(slot.technician_id, [view]);
      }
    }

    // Load dynamic customer reviews from existing JSONB columns (0 SQL migrations)
    const submittedReviewsByTech = new Map<string, DynamicCustomerReview[]>();
    try {
      const { data: techBookings } = await admin
        .from("bookings")
        .select("id, technician_id, masked_area")
        .in("technician_id", techIds);

      const bookingRows = (techBookings ?? []) as Array<{
        id: string;
        technician_id: string;
        masked_area?: string | null;
      }>;
      const bookingToTech = new Map<string, { techId: string; area?: string }>();
      for (const b of bookingRows) {
        bookingToTech.set(String(b.id), {
          techId: String(b.technician_id),
          area: b.masked_area || undefined,
        });
      }

      if (bookingRows.length > 0) {
        const { data: reviewTxs } = await admin
          .from("escrow_transactions")
          .select("booking_id, diagnostic_handover_report, webhook_event_log, updated_at")
          .in(
            "booking_id",
            bookingRows.map((b) => b.id)
          );

        for (const tx of (reviewTxs ?? []) as Array<Partial<EscrowTransaction>>) {
          const bookingId = String(tx.booking_id ?? "");
          const mapping = bookingToTech.get(bookingId);
          if (!mapping) continue;

          const handoverObj = tx.diagnostic_handover_report as
            | ({ customer_review?: DynamicCustomerReview | null } | null)
            | undefined;
          const storedReview = handoverObj?.customer_review;

          let parsedReview: DynamicCustomerReview | null = null;
          if (storedReview && typeof storedReview.rating === "number") {
            parsedReview = {
              ...storedReview,
              booking_id: storedReview.booking_id || bookingId,
              technician_id: storedReview.technician_id || mapping.techId,
            };
          } else if (Array.isArray(tx.webhook_event_log)) {
            const ev = tx.webhook_event_log.find(
              (entry) =>
                entry &&
                entry.event === "submit_review" &&
                typeof entry.review_rating === "number"
            );
            if (ev && typeof ev.review_rating === "number") {
              parsedReview = {
                id: `rev-booking-${bookingId}`,
                booking_id: bookingId,
                technician_id: mapping.techId,
                author_name: "Verified Homeowner",
                area: mapping.area,
                rating: ev.review_rating,
                comment: ev.review_comment || "Completed repair via ToolMate.",
                tags: Array.isArray(ev.review_tags) ? ev.review_tags : [],
                created_at: ev.timestamp || tx.updated_at || new Date().toISOString(),
              };
            }
          }

          if (parsedReview) {
            const list = submittedReviewsByTech.get(mapping.techId) ?? [];
            list.push(parsedReview);
            submittedReviewsByTech.set(mapping.techId, list);
          }
        }
      }
    } catch {
      // Non-fatal: continue with baseline reviews if DB mock omits review query
    }

    const technicians: (TechnicianDirectoryRecord & {
      accepts_online_consult: boolean;
      experience_years: string;
      available_dates: string[];
      day_off_dates: string[];
      working_hours: WorkingHoursConfig;
      slots: ExtendedSlotView[];
    })[] = rows
      .map((row) => {
        const baselineRating = Number(row.rating ?? 5);
        const baselineCount = Number(row.jobs_count ?? 0);
        const distanceKm =
          typeof row.distance_km === "number" && Number.isFinite(row.distance_km)
            ? Math.round(row.distance_km * 100) / 100
            : 999;

        const location =
          typeof row.lat === "number" && typeof row.lng === "number"
            ? { lat: row.lat, lng: row.lng }
            : null;

        const allTechSlots = deduplicateAvailabilitySlots(
          slotsByTech.get(row.id) ?? [],
          { technicianIdFallback: row.id, activeSlotIds }
        );
        const upcomingWindowSlots = allTechSlots.filter((s) =>
          windowDateSet.has(s.date_key)
        );
        const baseSlots =
          upcomingWindowSlots.length > 0
            ? upcomingWindowSlots
            : allTechSlots.filter(
                (s) => s.date_key >= todayDateKey || !realMode
              );
        const techSlots = realMode
          ? baseSlots.filter((s) => !s.is_passed)
          : baseSlots;

        const availableDates = Array.from(
          new Set(
            techSlots.filter((s) => s.is_available).map((s) => s.date_key)
          )
        ).sort();
        const techDayOverrides = extractDayOverrides(row.verification_profile);
        const dayOffDates = dates
          .filter((d) => {
            const ov = techDayOverrides[d.dateKey];
            if (ov?.day_off === true) {
              return !techSlots.some(
                (s) => s.date_key === d.dateKey && s.is_available
              );
            }
            return false;
          })
          .map((d) => d.dateKey);
        const workingHours =
          workingHoursByTech.get(row.id) ??
          resolveWorkingHoursConfig(row.id, row.verification_profile);

        const trust = resolveTechnicianVerification(
          row.id,
          row.verification_tier,
          row.verification_profile,
          row.area,
          row.jobs_count
        );

        const rawProfileMeta = (row.verification_profile ?? null) as
          | (VerificationProfile & {
              service_radius_km?: number;
              avatar_url?: string;
            })
          | null;

        const serviceRadiusKm = normalizeServiceRadiusKm(
          row.service_radius_km ?? rawProfileMeta?.service_radius_km,
          DEFAULT_PILOT_TECH_RADIUS_KM
        );

        const avatarUrl = resolveTechnicianAvatarUrl(
          row.id,
          row.avatar_url ?? rawProfileMeta?.avatar_url
        );

        const liveReviews = submittedReviewsByTech.get(row.id) ?? [];
        const reviewSummary = computeTechnicianReviewSummary({
          techId: row.id,
          baselineRating,
          baselineCount,
          submittedReviews: liveReviews,
          tradeCategory: row.trade_category,
        });

        const acceptsOnlineConsult = resolveAcceptsOnlineConsult(
          row.id,
          row.verification_profile,
          Boolean(row.is_verified)
        );
        const isDemoAccount =
          isPilotTechnicianId(row.id) ||
          isPilotProfileId(row.user_id) ||
          (row.email || "").toLowerCase().endsWith("@toolmate.demo");
        const experienceYears = resolveTechnicianExperienceYears(
          row.id,
          row.verification_profile,
          null,
          isDemoAccount
        );
        const mergedVerificationProfile = {
          tier1_identity: trust.verification_profile.tier1_identity,
          tier2_competency: trust.verification_profile.tier2_competency,
          tier3_track_record: trust.verification_profile.tier3_track_record,
          accepts_online_consult: acceptsOnlineConsult,
        } as VerificationProfile;

        return {
          id: row.id,
          user_id: row.user_id,
          name: row.full_name,
          full_name: row.full_name,
          initials: getInitials(row.full_name),
          avatar_url: avatarUrl ?? null,
          is_demo_account: isDemoAccount,
          trade_category: row.trade_category,
          specialty:
            row.specialty || DEFAULT_SPECIALTY_BY_CATEGORY[row.trade_category],
          experience_years: experienceYears,
          is_verified: Boolean(row.is_verified),
          accepts_online_consult: acceptsOnlineConsult,
          verification_tier: trust.verification_tier,
          verification_profile: mergedVerificationProfile,
          rating: liveReviews.length > 0 ? reviewSummary.averageRating : baselineRating,
          review_count: reviewSummary.totalReviews,
          rating_distribution: reviewSummary.distribution,
          recent_reviews: liveReviews,
          jobs_count: baselineCount,
          distance_km: distanceKm,
          service_radius_km: serviceRadiusKm,
          area: row.area || "Depok",
          base_inspection_fee: Number(row.base_inspection_fee ?? 35000),
          inspection_fee: Number(row.base_inspection_fee ?? 35000),
          weekly_hours: row.weekly_hours || "Mon–Sat · 08:00 – 18:00",
          working_hours: workingHours,
          available_dates: availableDates,
          day_off_dates: dayOffDates,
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
          real_mode: realMode,
          dates,
        },
      });
    }

    const withinHub = technicians.filter(
      (t) => t.distance_km <= SERVICE_RADIUS_KM
    );

    if (withinHub.length > 0) {
      const localTechs = withinHub.filter((t) =>
        isWithinTechnicianRadius(t.distance_km, t.service_radius_km)
      );
      return apiOk(localTechs, 200, {
        technicians: localTechs,
        meta: {
          service_radius_km: SERVICE_RADIUS_KM,
          out_of_service_area: false,
          nearest_hub: inferHubNameFromArea(
            (localTechs[0] ?? withinHub[0]).area,
            (localTechs[0] ?? withinHub[0]).location
          ),
          total_all_regions: technicians.length,
          real_mode: realMode,
          dates,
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
        real_mode: realMode,
        dates,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load technicians.";
    return apiError(message, "TECHNICIANS_FETCH_FAILED", 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    if (typeof body.accepts_online_consult !== "boolean") {
      return apiError(
        "accepts_online_consult must be a boolean.",
        "INVALID_INPUT",
        400
      );
    }

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    const requestedTechId =
      typeof body.technician_id === "string" && body.technician_id.trim()
        ? body.technician_id.trim()
        : null;

    if (requestedTechId && !isValidUuid(requestedTechId)) {
      return apiError(
        "technician_id must be a valid UUID.",
        "INVALID_TECHNICIAN_ID",
        400
      );
    }

    type PatchTechRow = {
      id: string;
      user_id: string;
      is_verified: boolean;
      verification_profile?: Record<string, unknown> | null;
    };
    let techRow: PatchTechRow | null = null;

    if (authUser) {
      if (requestedTechId) {
        const { data, error } = await admin
          .from("technicians")
          .select("id, user_id, is_verified, verification_profile")
          .eq("id", requestedTechId)
          .maybeSingle();
        if (error) {
          return apiError("Failed to load technician profile.", "DB_QUERY_FAILED", 500);
        }
        if (!data || String(data.user_id) !== authUser.id) {
          return apiError(
            "You do not have permission to update this technician profile.",
            "FORBIDDEN",
            403
          );
        }
        techRow = data as PatchTechRow;
      } else {
        const { data, error } = await admin
          .from("technicians")
          .select("id, user_id, is_verified, verification_profile")
          .eq("user_id", authUser.id)
          .maybeSingle();
        if (error) {
          return apiError("Failed to load technician profile.", "DB_QUERY_FAILED", 500);
        }
        if (!data) {
          return apiError("Technician profile not found.", "TECHNICIAN_NOT_FOUND", 404);
        }
        techRow = data as PatchTechRow;
      }
    } else {
      if (!requestedTechId) {
        return apiError(
          "technician_id is required when updating in demo mode.",
          "INVALID_TECHNICIAN_ID",
          400
        );
      }
      const { data, error } = await admin
        .from("technicians")
        .select("id, user_id, is_verified, verification_profile")
        .eq("id", requestedTechId)
        .maybeSingle();
      if (error) {
        return apiError("Failed to load technician profile.", "DB_QUERY_FAILED", 500);
      }
      if (!data) {
        return apiError("Technician profile not found.", "TECHNICIAN_NOT_FOUND", 404);
      }
      const anonBlocked = assertAnonymousTechnicianPilotScope(
        data as PatchTechRow
      );
      if (anonBlocked) return anonBlocked;
      techRow = data as PatchTechRow;
    }

    if (!techRow || !Boolean(techRow.is_verified)) {
      return apiError(
        "Your account must be verified before enabling Online Tech Consult.",
        "TECHNICIAN_NOT_VERIFIED",
        403
      );
    }

    const existingProfile =
      techRow.verification_profile &&
      typeof techRow.verification_profile === "object" &&
      !Array.isArray(techRow.verification_profile)
        ? techRow.verification_profile
        : {};

    const mergedProfile = {
      ...existingProfile,
      accepts_online_consult: body.accepts_online_consult,
    };

    const { error: updateErr } = await admin
      .from("technicians")
      .update({ verification_profile: mergedProfile })
      .eq("id", techRow.id);

    if (updateErr) {
      return apiError(
        updateErr.message || "Failed to update online consult preference.",
        "TECHNICIAN_UPDATE_FAILED",
        500
      );
    }

    return apiOk(
      {
        technician_id: techRow.id,
        accepts_online_consult: body.accepts_online_consult,
        verification_profile: mergedProfile,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update technician preference.";
    return apiError(message, "TECHNICIAN_PATCH_FAILED", 500);
  }
}
