import {
  INSPECTION_FEE_IDR,
  TRAVEL_BUFFER_MINUTES,
  apiError,
  apiOk,
  buildTomorrowWibSlotWindow,
  createSupabaseAdmin,
} from "@/lib/supabase";
import { PILOT_VERIFICATION_BY_TECH_ID } from "@/lib/technicianTrust";
import {
  MULTI_REGION_PROFILES,
  MULTI_REGION_SLOT_IDS,
  MULTI_REGION_TECHNICIANS,
} from "@/lib/multiRegionPros";
import { clearInMemoryChatStore } from "@/lib/proChatStore";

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

export async function POST() {
  try {
    const admin = createSupabaseAdmin();

    // 1. Clear transient demo tables in FK-safe order
    clearInMemoryChatStore();
    await admin
      .from("booking_messages")
      .delete()
      .not("id", "is", null)
      .then(() => undefined, () => undefined);

    const { error: escrowDelErr } = await admin
      .from("escrow_transactions")
      .delete()
      .not("id", "is", null);

    if (escrowDelErr) {
      return apiError(
        `Failed to clear escrow_transactions: ${escrowDelErr.message}`,
        "DEMO_RESET_FAILED",
        500
      );
    }

    const { error: bookingsDelErr } = await admin
      .from("bookings")
      .delete()
      .not("id", "is", null);

    if (bookingsDelErr) {
      return apiError(
        `Failed to clear bookings: ${bookingsDelErr.message}`,
        "DEMO_RESET_FAILED",
        500
      );
    }

    const { error: reqDelErr } = await admin
      .from("service_requests")
      .delete()
      .not("id", "is", null);

    if (reqDelErr) {
      return apiError(
        `Failed to clear service_requests: ${reqDelErr.message}`,
        "DEMO_RESET_FAILED",
        500
      );
    }

    // 2. Restore canonical 7 Depok profiles + 18 multi-region profiles & 24 verified technicians
    const allProfiles = [...PILOT_PROFILES, ...MULTI_REGION_PROFILES];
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

    // 3. Remove any non-pilot slots and restore the 48 clean pilot slots (12 Depok + 36 multi-region)
    const { error: extraSlotsErr } = await admin
      .from("availability_slots")
      .delete()
      .not("id", "in", `(${allSlotIds.join(",")})`);

    if (extraSlotsErr) {
      return apiError(
        `Failed to clean non-pilot slots: ${extraSlotsErr.message}`,
        "DEMO_RESET_FAILED",
        500
      );
    }

    const window1 = buildTomorrowWibSlotWindow(11, 13);
    const window2 = buildTomorrowWibSlotWindow(13, 15);

    const pilotSlots = allTechnicians.flatMap((tech, idx) => [
      {
        id: allSlotIds[idx * 2],
        technician_id: tech.id,
        slot_start: window1.slot_start,
        slot_end: window1.slot_end,
        is_locked: false,
        travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
      },
      {
        id: allSlotIds[idx * 2 + 1],
        technician_id: tech.id,
        slot_start: window2.slot_start,
        slot_end: window2.slot_end,
        is_locked: false,
        travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
      },
    ]);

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
