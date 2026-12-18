import {
  ACTIVE_BOOKING_STATUSES,
  INSPECTION_FEE_IDR,
  TRAVEL_BUFFER_MINUTES,
  apiError,
  apiOk,
  buildTomorrowWibSlotWindow,
  createSupabaseAdmin,
} from "@/lib/supabase";
import { isAdminRequestAuthenticated } from "@/lib/adminAuth";
import { resolveOptionalAuth } from "@/lib/authGuard";
import { PILOT_VERIFICATION_BY_TECH_ID } from "@/lib/technicianTrust";
import {
  MULTI_REGION_PROFILES,
  MULTI_REGION_SLOT_IDS,
  MULTI_REGION_TECHNICIANS,
} from "@/lib/multiRegionPros";
import { clearInMemoryChatStore } from "@/lib/proChatStore";
import {
  buildRateLimitResponse,
  checkRateLimit,
  getClientIp,
  recordRateLimitHit,
} from "@/lib/rateLimit";

const DEMO_RESET_IP_LIMIT = 3;
const DEMO_RESET_IP_WINDOW_MS = 10 * 60 * 1000;
const DEMO_RESET_GLOBAL_LIMIT = 1;
const DEMO_RESET_GLOBAL_WINDOW_MS = 60 * 1000;

const PILOT_PROFILES = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    role: "homeowner",
    full_name: "Rani",
    email: "rani@toolmate.demo",
    phone: "+6281210000001",
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    role: "technician",
    full_name: "Pak Budi",
    email: "budi@toolmate.demo",
    phone: "+6281210000002",
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    role: "technician",
    full_name: "Mas Andi",
    email: "andi@toolmate.demo",
    phone: "+6281210000003",
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    role: "technician",
    full_name: "Agus Santoso",
    email: "agus@toolmate.demo",
    phone: "+6281210000004",
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    role: "technician",
    full_name: "Dedi Kurniawan",
    email: "dedi@toolmate.demo",
    phone: "+6281210000005",
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    role: "technician",
    full_name: "Rizal Hidayat",
    email: "rizal@toolmate.demo",
    phone: "+6281210000006",
  },
  {
    id: "11111111-1111-4111-8111-111111111107",
    role: "technician",
    full_name: "Yusuf Rahman",
    email: "yusuf@toolmate.demo",
    phone: "+6281210000007",
  },
] as const;

const PILOT_TECHNICIANS = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    user_id: "11111111-1111-4111-8111-111111111102",
    trade_category: "ac",
    is_verified: true,
    rating: 4.9,
    location: "SRID=4326;POINT(106.8337 -6.3688)",
    base_inspection_fee: INSPECTION_FEE_IDR,
    specialty: "AC Specialist",
    area: "Margonda, Depok",
    jobs_count: 42,
    weekly_hours: "Mon–Sat · 08:00 – 18:00",
    map_pin_x: 132,
    map_pin_y: 52,
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    user_id: "11111111-1111-4111-8111-111111111103",
    trade_category: "ac",
    is_verified: true,
    rating: 4.8,
    location: "SRID=4326;POINT(106.8325 -6.3736)",
    base_inspection_fee: INSPECTION_FEE_IDR,
    specialty: "AC & Cooling Tech",
    area: "Pondok Cina, Depok",
    jobs_count: 35,
    weekly_hours: "Mon–Sat · 08:00 – 18:00",
    map_pin_x: 268,
    map_pin_y: 151,
  },
  {
    id: "22222222-2222-4222-8222-222222222203",
    user_id: "11111111-1111-4111-8111-111111111104",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.85,
    location: "SRID=4326;POINT(106.8178 -6.3788)",
    base_inspection_fee: INSPECTION_FEE_IDR,
    specialty: "Plumbing Specialist",
    area: "Beji, Depok",
    jobs_count: 31,
    weekly_hours: "Mon–Sat · 08:00 – 18:00",
    map_pin_x: 145,
    map_pin_y: 68,
  },
  {
    id: "22222222-2222-4222-8222-222222222204",
    user_id: "11111111-1111-4111-8111-111111111105",
    trade_category: "plumbing",
    is_verified: true,
    rating: 4.75,
    location: "SRID=4326;POINT(106.8165 -6.3636)",
    base_inspection_fee: INSPECTION_FEE_IDR,
    specialty: "Pipe & Drain Tech",
    area: "Kukusan, Depok",
    jobs_count: 24,
    weekly_hours: "Mon–Sat · 08:00 – 18:00",
    map_pin_x: 246,
    map_pin_y: 148,
  },
  {
    id: "22222222-2222-4222-8222-222222222205",
    user_id: "11111111-1111-4111-8111-111111111106",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.95,
    location: "SRID=4326;POINT(106.8012 -6.3544)",
    base_inspection_fee: INSPECTION_FEE_IDR,
    specialty: "Electrical Specialist",
    area: "Cinere, Depok",
    jobs_count: 51,
    weekly_hours: "Mon–Sat · 08:00 – 18:00",
    map_pin_x: 136,
    map_pin_y: 60,
  },
  {
    id: "22222222-2222-4222-8222-222222222206",
    user_id: "11111111-1111-4111-8111-111111111107",
    trade_category: "electrical",
    is_verified: true,
    rating: 4.8,
    location: "SRID=4326;POINT(106.8386 -6.3578)",
    base_inspection_fee: INSPECTION_FEE_IDR,
    specialty: "MCB & Wiring Tech",
    area: "Pondok Cina, Depok",
    jobs_count: 27,
    weekly_hours: "Mon–Sat · 08:00 – 18:00",
    map_pin_x: 256,
    map_pin_y: 158,
  },
] as const;

const PILOT_SLOT_IDS = [
  "33333333-3333-4333-8333-333333333301",
  "33333333-3333-4333-8333-333333333302",
  "33333333-3333-4333-8333-333333333303",
  "33333333-3333-4333-8333-333333333304",
  "33333333-3333-4333-8333-333333333305",
  "33333333-3333-4333-8333-333333333306",
  "33333333-3333-4333-8333-333333333307",
  "33333333-3333-4333-8333-333333333308",
  "33333333-3333-4333-8333-333333333309",
  "33333333-3333-4333-8333-333333333310",
  "33333333-3333-4333-8333-333333333311",
  "33333333-3333-4333-8333-333333333312",
] as const;

export async function POST(request: Request) {
  const secFetchSite = (request.headers.get("sec-fetch-site") || "")
    .trim()
    .toLowerCase();
  if (secFetchSite === "cross-site") {
    return apiError(
      "Cross-site demo reset requests are not allowed.",
      "CROSS_SITE_FORBIDDEN",
      403
    );
  }

  try {
    const admin = createSupabaseAdmin();

    const allProfiles = [...PILOT_PROFILES, ...MULTI_REGION_PROFILES];
    const pilotProfileIds = new Set<string>(allProfiles.map((p) => p.id));
    const pilotProfileIdList = Array.from(pilotProfileIds);

    // Block real signed-in non-pilot accounts from invoking demo reset (unless Admin session is active)
    const hasAdminSession = isAdminRequestAuthenticated(request);
    if (!hasAdminSession && request.headers.get("authorization")) {
      const auth = await resolveOptionalAuth(request, admin);
      if (auth.response) return auth.response;
      if (auth.user && !pilotProfileIds.has(auth.user.id)) {
        return apiError(
          "Demo reset is only available in Demo Mode.",
          "DEMO_RESET_FORBIDDEN",
          403
        );
      }
    }

    const ip = getClientIp(request);
    const ipKey = `demo-reset:ip:${ip}`;
    const globalKey = "demo-reset:global";
    const ipCheck = checkRateLimit(ipKey, DEMO_RESET_IP_LIMIT);
    if (!ipCheck.allowed) {
      return buildRateLimitResponse(
        ipCheck.retryAfterSeconds,
        "Demo reset limit reached. Please wait a few minutes and try again."
      );
    }
    const globalCheck = checkRateLimit(globalKey, DEMO_RESET_GLOBAL_LIMIT);
    if (!globalCheck.allowed) {
      return buildRateLimitResponse(
        globalCheck.retryAfterSeconds,
        "Demo data was just reset. Please wait a minute before resetting again."
      );
    }
    recordRateLimitHit(ipKey, DEMO_RESET_IP_WINDOW_MS);
    recordRateLimitHit(globalKey, DEMO_RESET_GLOBAL_WINDOW_MS);

    // 1. Clear ONLY transient pilot/demo rows in FK-safe order (preserve real-account data!)
    clearInMemoryChatStore();

    const { data: pilotRequestRows, error: reqLookupErr } = await admin
      .from("service_requests")
      .select("id")
      .in("homeowner_id", pilotProfileIdList);

    if (reqLookupErr) {
      return apiError(
        `Failed to query pilot service_requests: ${reqLookupErr.message}`,
        "DEMO_RESET_FAILED",
        500
      );
    }

    const pilotRequestIds = (pilotRequestRows ?? [])
      .map((r: { id?: unknown }) => (typeof r.id === "string" ? r.id : null))
      .filter((id): id is string => Boolean(id));

    let pilotBookingIds: string[] = [];
    if (pilotRequestIds.length > 0) {
      const { data: pilotBookingRows, error: bookingLookupErr } = await admin
        .from("bookings")
        .select("id")
        .in("request_id", pilotRequestIds);

      if (bookingLookupErr) {
        return apiError(
          `Failed to query pilot bookings: ${bookingLookupErr.message}`,
          "DEMO_RESET_FAILED",
          500
        );
      }

      pilotBookingIds = (pilotBookingRows ?? [])
        .map((b: { id?: unknown }) => (typeof b.id === "string" ? b.id : null))
        .filter((id): id is string => Boolean(id));
    }

    const chunkArray = <T,>(items: T[], size = 50): T[][] => {
      const chunks: T[][] = [];
      for (let i = 0; i < items.length; i += size) {
        chunks.push(items.slice(i, i + size));
      }
      return chunks;
    };

    if (pilotBookingIds.length > 0) {
      for (const batch of chunkArray(pilotBookingIds, 50)) {
        await admin
          .from("booking_messages")
          .delete()
          .in("booking_id", batch)
          .then(() => undefined, () => undefined);

        const { error: escrowDelErr } = await admin
          .from("escrow_transactions")
          .delete()
          .in("booking_id", batch);

        if (escrowDelErr) {
          return apiError(
            `Failed to clear pilot escrow_transactions: ${escrowDelErr.message}`,
            "DEMO_RESET_FAILED",
            500
          );
        }

        const { error: bookingsDelErr } = await admin
          .from("bookings")
          .delete()
          .in("id", batch);

        if (bookingsDelErr) {
          return apiError(
            `Failed to clear pilot bookings: ${bookingsDelErr.message}`,
            "DEMO_RESET_FAILED",
            500
          );
        }
      }
    }

    if (pilotRequestIds.length > 0) {
      for (const batch of chunkArray(pilotRequestIds, 50)) {
        const { error: reqDelErr } = await admin
          .from("service_requests")
          .delete()
          .in("id", batch);

        if (reqDelErr) {
          return apiError(
            `Failed to clear pilot service_requests: ${reqDelErr.message}`,
            "DEMO_RESET_FAILED",
            500
          );
        }
      }
    }

    // 2. Restore canonical 7 Depok profiles + 18 multi-region profiles & 24 verified technicians
    const allTechnicians = [
      ...PILOT_TECHNICIANS,
      ...MULTI_REGION_TECHNICIANS.map((t) => ({
        id: t.id,
        user_id: t.user_id,
        trade_category: t.trade_category,
        is_verified: t.is_verified,
        rating: t.rating,
        location: t.location,
        base_inspection_fee: t.base_inspection_fee,
        specialty: t.specialty,
        area: t.area,
        jobs_count: t.jobs_count,
        weekly_hours: t.weekly_hours,
        map_pin_x: t.map_pin_x,
        map_pin_y: t.map_pin_y,
      })),
    ];
    const allSlotIds = [...PILOT_SLOT_IDS, ...MULTI_REGION_SLOT_IDS];
    const allSlotIdSet = new Set<string>(allSlotIds);
    const pilotTechIds = allTechnicians.map((t) => t.id);

    const nowIso = new Date().toISOString();
    const { error: profErr } = await admin.from("profiles").upsert(
      allProfiles.map((p) => ({ ...p, consent_at: nowIso })),
      { onConflict: "id" }
    );

    if (profErr) {
      return apiError(
        `Failed to reset profiles: ${profErr.message}`,
        "DEMO_RESET_FAILED",
        500
      );
    }

    const pilotTechPayload = allTechnicians.map((tech) => {
      const trust = PILOT_VERIFICATION_BY_TECH_ID[tech.id];
      return trust
        ? {
            ...tech,
            verification_tier: trust.verification_tier,
            verification_profile: trust.verification_profile,
          }
        : { ...tech };
    });

    let { error: techErr } = await admin
      .from("technicians")
      .upsert(pilotTechPayload, { onConflict: "id" });

    // Pre-migration v3 fallback if verification columns are not yet present in DB
    if (techErr && (techErr.code === "PGRST204" || techErr.code === "42703")) {
      const retry = await admin
        .from("technicians")
        .upsert(allTechnicians, { onConflict: "id" });
      techErr = retry.error;
    }

    if (techErr) {
      return apiError(
        `Failed to reset technicians: ${techErr.message}`,
        "DEMO_RESET_FAILED",
        500
      );
    }

    // 3. Preserve any slots referenced by remaining (real-account) bookings; clean only unused non-pilot slots on pilot technicians
    const { data: remainingBookings } = await admin
      .from("bookings")
      .select("slot_id, status");

    const activeLockStatuses = new Set<string>([
      ...ACTIVE_BOOKING_STATUSES,
      "DISPUTED",
      "UNDER_CS_REVIEW",
    ]);
    const referencedSlotIds = new Set<string>();
    const activeRealBookedSlotIds = new Set<string>();

    for (const row of (remainingBookings ?? []) as Array<{
      slot_id?: unknown;
      status?: unknown;
    }>) {
      if (typeof row.slot_id === "string" && row.slot_id) {
        referencedSlotIds.add(row.slot_id);
        if (typeof row.status === "string" && activeLockStatuses.has(row.status)) {
          activeRealBookedSlotIds.add(row.slot_id);
        }
      }
    }

    const existingSlotMap = new Map<
      string,
      { id: string; is_locked?: boolean }
    >();
    const SLOT_SCAN_PAGE_SIZE = 500;
    const MAX_SCAN_PAGES_PER_PASS = 100;
    const MAX_CLEANUP_PASSES = 10;

    for (let pass = 0; pass < MAX_CLEANUP_PASSES; pass += 1) {
      const removableExtraSlotIds: string[] = [];

      for (let page = 0; page < MAX_SCAN_PAGES_PER_PASS; page += 1) {
        const from = page * SLOT_SCAN_PAGE_SIZE;
        const to = from + SLOT_SCAN_PAGE_SIZE - 1;
        const { data: slotPage, error: slotPageErr } = await admin
          .from("availability_slots")
          .select("id, is_locked")
          .in("technician_id", pilotTechIds)
          .order("id", { ascending: true })
          .range(from, to);

        if (slotPageErr) {
          return apiError(
            `Failed to query pilot availability_slots: ${slotPageErr.message}`,
            "DEMO_RESET_FAILED",
            500
          );
        }

        const rowsInPage = (slotPage ?? []) as Array<{
          id?: unknown;
          is_locked?: unknown;
        }>;
        for (const s of rowsInPage) {
          if (typeof s.id !== "string" || !s.id) continue;
          if (allSlotIdSet.has(s.id) || referencedSlotIds.has(s.id)) {
            existingSlotMap.set(s.id, {
              id: s.id,
              is_locked: Boolean(s.is_locked),
            });
          } else {
            removableExtraSlotIds.push(s.id);
          }
        }

        if (rowsInPage.length < SLOT_SCAN_PAGE_SIZE) {
          break;
        }
      }

      if (removableExtraSlotIds.length === 0) {
        break;
      }

      for (const batch of chunkArray(removableExtraSlotIds, 50)) {
        const { error: extraSlotsErr } = await admin
          .from("availability_slots")
          .delete()
          .in("id", batch);

        if (extraSlotsErr) {
          return apiError(
            `Failed to clean non-pilot slots: ${extraSlotsErr.message}`,
            "DEMO_RESET_FAILED",
            500
          );
        }
      }
    }

    const window1 = buildTomorrowWibSlotWindow(11, 13);
    const window2 = buildTomorrowWibSlotWindow(13, 15);

    const pilotSlots: Array<{
      id: string;
      technician_id: string;
      slot_start: string;
      slot_end: string;
      is_locked: boolean;
      travel_buffer_minutes: number;
    }> = [];
    const referencedToLockIds: string[] = [];

    for (let idx = 0; idx < allTechnicians.length; idx += 1) {
      const tech = allTechnicians[idx];
      const candidates = [
        { slotId: allSlotIds[idx * 2], win: window1 },
        { slotId: allSlotIds[idx * 2 + 1], win: window2 },
      ];
      for (const { slotId, win } of candidates) {
        // Never overwrite slot_start/slot_end for an existing slot referenced by a real booking
        if (referencedSlotIds.has(slotId) && existingSlotMap.has(slotId)) {
          if (
            activeRealBookedSlotIds.has(slotId) &&
            !existingSlotMap.get(slotId)?.is_locked
          ) {
            referencedToLockIds.push(slotId);
          }
          continue;
        }
        pilotSlots.push({
          id: slotId,
          technician_id: tech.id,
          slot_start: win.slot_start,
          slot_end: win.slot_end,
          is_locked: activeRealBookedSlotIds.has(slotId),
          travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
        });
      }
    }

    if (referencedToLockIds.length > 0) {
      await admin
        .from("availability_slots")
        .update({ is_locked: true })
        .in("id", referencedToLockIds);
    }

    if (pilotSlots.length > 0) {
      const { error: slotsErr } = await admin
        .from("availability_slots")
        .upsert(pilotSlots, { onConflict: "id" });

      if (slotsErr) {
        return apiError(
          `Failed to reset availability slots: ${slotsErr.message}`,
          "DEMO_RESET_FAILED",
          500
        );
      }
    }

    return apiOk(
      {
        reset: true,
        profiles_count: allProfiles.length,
        technicians_count: allTechnicians.length,
        slots_count: pilotSlots.length,
        cleared_tables: ["escrow_transactions", "bookings", "service_requests"],
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reset demo data.";
    return apiError(message, "DEMO_RESET_FAILED", 500);
  }
}
