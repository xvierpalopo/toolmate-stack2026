import type {
  DynamicCustomerReview,
  HandyTriageResult,
  RatingDistributionCounts,
  TradeCategory,
  VerificationProfile,
} from "@/types/database";
import {
  DEMO_HOMEOWNER_AVATAR,
  DEMO_TECHNICIAN_AVATAR,
  TECH_AVATAR_BY_ID,
} from "@/lib/avatars";
import {
  DEFAULT_PILOT_TECH_RADIUS_KM,
  isWithinTechnicianRadius,
  type TechnicianBaseLocation,
} from "@/lib/technicianLocation";
import { PILOT_VERIFICATION_BY_TECH_ID } from "@/lib/technicianTrust";
import { resolveTechnicianExperienceYears } from "@/lib/technicianExperience";
import { MULTI_REGION_TECHNICIANS } from "@/lib/multiRegionPros";
import {
  DEPOK_PILOT_CENTER,
  SERVICE_RADIUS_KM,
  haversineKm,
  type GeoCoords,
} from "@/lib/geo";
import {
  OPTIMAL_HAZARD_THRESHOLD,
  evaluateDeterministicSafety,
  resolveFinalHazardDecision,
  type TriageWithSafety,
} from "@/lib/safetyRules";
import type {
  HandyAppSnapshot,
  HandyPageContextPayload,
  HandySuggestedAction,
} from "@/lib/handyContext";
import type { Locale } from "@/lib/i18n";

export const DEMO_USERS = {
  homeowner: {
    id: "11111111-1111-4111-8111-111111111101",
    role: "homeowner" as const,
    name: "Rani",
    initials: "R",
    avatarUrl: DEMO_HOMEOWNER_AVATAR,
    subtitle: "Renter • Kukusan, Depok",
    locationLabel: "Kukusan, Depok",
    fullAddress: "Jl. Kukusan Raya No. 18, Beji, Depok",
    email: "rani@toolmate.demo",
  },
  technician: {
    id: "11111111-1111-4111-8111-111111111102",
    role: "technician" as const,
    name: "Pak Budi",
    initials: "PB",
    avatarUrl: DEMO_TECHNICIAN_AVATAR,
    subtitle: "AC Specialist • KTP Verified",
    locationLabel: "Margonda, Depok",
    email: "budi@toolmate.demo",
  },
};

export interface TechnicianSlotView {
  id: string;
  technician_id?: string;
  label: string;
  slot_start: string;
  slot_end: string;
  is_locked: boolean;
  has_active_booking?: boolean;
  is_available?: boolean;
  travel_buffer_minutes: number;
}

export interface TechnicianDirectoryItem {
  id: string;
  user_id: string;
  name: string;
  full_name?: string;
  initials: string;
  avatar_url?: string | null;
  email?: string;
  phone?: string | null;
  is_demo_account?: boolean;
  trade_category: TradeCategory;
  specialty: string;
  experience_years?: string;
  is_verified: boolean;
  verification_tier?: number;
  verification_profile?: VerificationProfile;
  rating: number;
  review_count?: number;
  rating_distribution?: RatingDistributionCounts;
  recent_reviews?: DynamicCustomerReview[];
  jobs_count: number;
  distance_km: number;
  service_radius_km?: number;
  area: string;
  base_inspection_fee: number;
  inspection_fee: number;
  weekly_hours?: string;
  map_pin: { x: number; y: number };
  location?: { lat: number; lng: number } | null;
  slots: TechnicianSlotView[];
}

const RAW_FALLBACK_TECHNICIANS: TechnicianDirectoryItem[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    user_id: "11111111-1111-4111-8111-111111111102",
    name: "Pak Budi",
    initials: "PB",
    trade_category: "ac",
    specialty: "AC Specialist",
    is_verified: true,
    ...PILOT_VERIFICATION_BY_TECH_ID["22222222-2222-4222-8222-222222222201"],
    rating: 4.9,
    jobs_count: 42,
    distance_km: 0.8,
    area: "Margonda, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 116, y: 166 },
    location: { lat: -6.3688, lng: 106.8337 },
    slots: [
      {
        id: "slot-budi-09",
        label: "09:00 – 11:00",
        slot_start: "09:00",
        slot_end: "11:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333301",
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333302",
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-budi-15",
        label: "15:00 – 17:00",
        slot_start: "15:00",
        slot_end: "17:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
    ],
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    user_id: "11111111-1111-4111-8111-111111111103",
    name: "Mas Andi",
    initials: "MA",
    trade_category: "ac",
    specialty: "AC & Cooling Tech",
    is_verified: true,
    ...PILOT_VERIFICATION_BY_TECH_ID["22222222-2222-4222-8222-222222222202"],
    rating: 4.8,
    jobs_count: 35,
    distance_km: 2.4,
    area: "Pondok Cina, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 268, y: 151 },
    location: { lat: -6.3736, lng: 106.8325 },
    slots: [
      {
        id: "slot-andi-09",
        label: "09:00 – 11:00",
        slot_start: "09:00",
        slot_end: "11:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333303",
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333304",
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-andi-15",
        label: "15:00 – 17:00",
        slot_start: "15:00",
        slot_end: "17:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
    ],
  },
  {
    id: "22222222-2222-4222-8222-222222222225",
    user_id: "11111111-1111-4111-8111-111111111108",
    name: "Bang Reza",
    initials: "BR",
    trade_category: "ac",
    specialty: "AC Technician",
    is_verified: true,
    ...PILOT_VERIFICATION_BY_TECH_ID["22222222-2222-4222-8222-222222222225"],
    rating: 4.8,
    jobs_count: 29,
    distance_km: 3.1,
    area: "Beji, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 186, y: 205 },
    location: { lat: -6.3765, lng: 106.817 },
    slots: [
      {
        id: "slot-reza-09",
        label: "09:00 – 11:00",
        slot_start: "09:00",
        slot_end: "11:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-reza-11",
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-reza-13",
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-reza-15",
        label: "15:00 – 17:00",
        slot_start: "15:00",
        slot_end: "17:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
    ],
  },
  {
    id: "22222222-2222-4222-8222-222222222203",
    user_id: "11111111-1111-4111-8111-111111111104",
    name: "Agus Santoso",
    initials: "AS",
    trade_category: "plumbing",
    specialty: "Plumbing Specialist",
    is_verified: true,
    ...PILOT_VERIFICATION_BY_TECH_ID["22222222-2222-4222-8222-222222222203"],
    rating: 4.85,
    jobs_count: 31,
    distance_km: 1.5,
    area: "Beji, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 145, y: 68 },
    location: { lat: -6.3788, lng: 106.8178 },
    slots: [
      {
        id: "slot-agus-09",
        label: "09:00 – 11:00",
        slot_start: "09:00",
        slot_end: "11:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333305",
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333306",
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-agus-15",
        label: "15:00 – 17:00",
        slot_start: "15:00",
        slot_end: "17:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
    ],
  },
  {
    id: "22222222-2222-4222-8222-222222222204",
    user_id: "11111111-1111-4111-8111-111111111105",
    name: "Dedi Kurniawan",
    initials: "DK",
    trade_category: "plumbing",
    specialty: "Pipe & Drain Tech",
    is_verified: true,
    ...PILOT_VERIFICATION_BY_TECH_ID["22222222-2222-4222-8222-222222222204"],
    rating: 4.75,
    jobs_count: 24,
    distance_km: 2.8,
    area: "Kukusan, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 246, y: 148 },
    location: { lat: -6.378, lng: 106.8055 },
    slots: [
      {
        id: "slot-dedi-09",
        label: "09:00 – 11:00",
        slot_start: "09:00",
        slot_end: "11:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333307",
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333308",
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-dedi-15",
        label: "15:00 – 17:00",
        slot_start: "15:00",
        slot_end: "17:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
    ],
  },
  {
    id: "22222222-2222-4222-8222-222222222205",
    user_id: "11111111-1111-4111-8111-111111111106",
    name: "Rizal Hidayat",
    initials: "RH",
    trade_category: "electrical",
    specialty: "Electrical Specialist",
    is_verified: true,
    ...PILOT_VERIFICATION_BY_TECH_ID["22222222-2222-4222-8222-222222222205"],
    rating: 4.95,
    jobs_count: 51,
    distance_km: 1.4,
    area: "Cinere, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 136, y: 60 },
    location: { lat: -6.356, lng: 106.8155 },
    slots: [
      {
        id: "slot-rizal-09",
        label: "09:00 – 11:00",
        slot_start: "09:00",
        slot_end: "11:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333309",
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333310",
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-rizal-15",
        label: "15:00 – 17:00",
        slot_start: "15:00",
        slot_end: "17:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
    ],
  },
  {
    id: "22222222-2222-4222-8222-222222222206",
    user_id: "11111111-1111-4111-8111-111111111107",
    name: "Yusuf Rahman",
    initials: "YR",
    trade_category: "electrical",
    specialty: "MCB & Wiring Tech",
    is_verified: true,
    ...PILOT_VERIFICATION_BY_TECH_ID["22222222-2222-4222-8222-222222222206"],
    rating: 4.8,
    jobs_count: 27,
    distance_km: 2.9,
    area: "Pondok Cina, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 256, y: 158 },
    location: { lat: -6.381, lng: 106.8425 },
    slots: [
      {
        id: "slot-yusuf-09",
        label: "09:00 – 11:00",
        slot_start: "09:00",
        slot_end: "11:00",
        is_locked: true,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333311",
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "33333333-3333-4333-8333-333333333312",
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
      {
        id: "slot-yusuf-15",
        label: "15:00 – 17:00",
        slot_start: "15:00",
        slot_end: "17:00",
        is_locked: false,
        travel_buffer_minutes: 30,
      },
    ],
  },
  ...MULTI_REGION_TECHNICIANS.map<TechnicianDirectoryItem>((t) => ({
    id: t.id,
    user_id: t.user_id,
    name: t.name,
    full_name: t.name,
    initials: t.initials,
    trade_category: t.trade_category,
    specialty: t.specialty,
    is_verified: true,
    verification_tier: t.verification_tier,
    verification_profile: t.verification_profile,
    rating: t.rating,
    jobs_count: t.jobs_count,
    distance_km: 1.2,
    area: t.area,
    base_inspection_fee: t.base_inspection_fee,
    inspection_fee: t.base_inspection_fee,
    weekly_hours: t.weekly_hours,
    map_pin: { x: t.map_pin_x, y: t.map_pin_y },
    location: { lat: t.lat, lng: t.lng },
    avatar_url: t.avatar_url ?? TECH_AVATAR_BY_ID[t.id],
    service_radius_km: t.service_radius_km ?? DEFAULT_PILOT_TECH_RADIUS_KM,
    slots: [
      {
        id: t.slot_ids[0],
        technician_id: t.id,
        label: "11:00 – 13:00",
        slot_start: "11:00",
        slot_end: "13:00",
        is_locked: false,
        is_available: true,
        travel_buffer_minutes: 30,
      },
      {
        id: t.slot_ids[1],
        technician_id: t.id,
        label: "13:00 – 15:00",
        slot_start: "13:00",
        slot_end: "15:00",
        is_locked: false,
        is_available: true,
        travel_buffer_minutes: 30,
      },
    ],
  })),
];

export const FALLBACK_TECHNICIANS: TechnicianDirectoryItem[] =
  RAW_FALLBACK_TECHNICIANS.map((t) => ({
    ...t,
    avatar_url: t.avatar_url ?? TECH_AVATAR_BY_ID[t.id],
    service_radius_km: t.service_radius_km ?? DEFAULT_PILOT_TECH_RADIUS_KM,
    experience_years: resolveTechnicianExperienceYears(
      t.id,
      t.verification_profile,
      t.experience_years,
      true
    ),
  }));

export function getFallbackTechniciansForCoords(
  coords?: GeoCoords | null,
  category?: TradeCategory | "all",
  baseOverrides?: Record<string, TechnicianBaseLocation>
): TechnicianDirectoryItem[] {
  const origin = coords ?? DEPOK_PILOT_CENTER;
  const pool =
    !category || category === "all"
      ? FALLBACK_TECHNICIANS
      : FALLBACK_TECHNICIANS.filter((t) => t.trade_category === category);

  const scored = pool
    .map((tech) => {
      const override = baseOverrides?.[tech.id];
      const effectiveLocation = override?.coords ?? tech.location;
      const effectiveRadius =
        override?.serviceRadiusKm ??
        tech.service_radius_km ??
        DEFAULT_PILOT_TECH_RADIUS_KM;
      const effectiveArea = override?.areaLabel || tech.area;
      const dist = effectiveLocation
        ? Math.round(
            haversineKm(
              origin.lat,
              origin.lng,
              effectiveLocation.lat,
              effectiveLocation.lng
            ) * 100
          ) / 100
        : tech.distance_km;
      return {
        ...tech,
        area: effectiveArea,
        location: effectiveLocation,
        service_radius_km: effectiveRadius,
        distance_km: dist,
      };
    })
    .sort((a, b) => a.distance_km - b.distance_km || b.rating - a.rating);

  const withinHub = scored.filter((t) => t.distance_km <= SERVICE_RADIUS_KM);
  if (withinHub.length > 0) {
    return withinHub.filter((t) =>
      isWithinTechnicianRadius(t.distance_km, t.service_radius_km)
    );
  }

  const closest = scored[0];
  if (!closest?.location) return scored;
  const hubLat = closest.location.lat;
  const hubLng = closest.location.lng;
  return scored.filter(
    (t) =>
      t.location &&
      haversineKm(hubLat, hubLng, t.location.lat, t.location.lng) <=
        SERVICE_RADIUS_KM
  );
}

export const DEFAULT_TRIAGE_RESULT: TriageWithSafety = {
  trade_category: "ac",
  issue_summary: "AC Indoor Unit Leaking",
  safety_alert:
    "Water is leaking near a wall outlet. Turn off the room MCB breaker immediately. Do not open the AC unit yourself.",
  symptom_checklist: [
    "Water dripping from indoor unit",
    "Near electrical outlet / socket",
  ],
  estimated_price_min: 150000,
  estimated_price_max: 300000,
  job_brief:
    "Likely clogged drain line or frozen coil. Symptoms: Dripping water + warm air.",
  hazard_score: 90,
  hazard_reasons: [
    "Water dripping from indoor AC unit near wall electrical outlet",
    "High risk of electrical short circuit or shock",
  ],
  is_hazard: true,
  decision_source: "deterministic_rule_override",
  threshold_used: OPTIMAL_HAZARD_THRESHOLD,
  matched_safety_rules: ["chip:near electrical outlet", "chip:socket"],
};

export function getFallbackTriageResult(
  description: string,
  symptoms: string[] = [],
  locale: Locale = "en"
): TriageWithSafety {
  const isId = locale === "id";
  const combined = `${description} ${symptoms.join(" ")}`.toLowerCase();
  const ruleResult = evaluateDeterministicSafety(symptoms, description);

  const finalizeFallbackTriage = (
    base: HandyTriageResult,
    heuristicScore: number,
    heuristicReasons: string[]
  ): TriageWithSafety => {
    const decision = resolveFinalHazardDecision(
      heuristicScore,
      base.safety_alert,
      ruleResult,
      OPTIMAL_HAZARD_THRESHOLD
    );
    const reasons = heuristicReasons.filter(Boolean).slice(0, 3);
    if (reasons.length === 0 && ruleResult.triggered) {
      reasons.push(
        isId
          ? "Terdeteksi indikator potensi bahaya dari catatan atau gejala yang Anda pilih."
          : `Matched deterministic safety rule: ${ruleResult.matchedRules.slice(0, 2).join(", ")}`
      );
    }
    const localizedAlert =
      isId && decision.is_hazard && base.safety_alert
        ? base.safety_alert
        : isId && decision.is_hazard
          ? "Terdeteksi potensi bahaya keamanan. Matikan MCB ruangan jika aman dijangkau, jauhi area basah atau colokan, dan jangan membongkar unit sendiri."
          : decision.safety_alert;
    return {
      ...base,
      safety_alert: localizedAlert,
      hazard_score: ruleResult.triggered
        ? Math.max(heuristicScore, 85)
        : heuristicScore,
      hazard_reasons: reasons,
      is_hazard: decision.is_hazard,
      decision_source: ruleResult.triggered
        ? "deterministic_rule_override"
        : "fallback_keyword",
      threshold_used: decision.threshold_used,
      matched_safety_rules: decision.matched_safety_rules,
    };
  };

  const hasSparkOrBurning =
    /spark|burning|smoke|gosong|percikan|api|short circuit|korslet/.test(
      combined
    );
  const hasElectricalContext =
    /mcb|breaker|jeglek|outlet|socket|stopkontak|switch|saklar|lamp|lampu|wiring|kabel|listrik|electric/.test(
      combined
    );
  const hasPlumbingContext =
    /pipe|pipa|sink|wastafel|faucet|keran|kran|toilet|wc|clog|mampet|saluran|drain|pump|pompa|plumb/.test(
      combined
    );
  const hasAcContext =
    /\bac\b|air cond|cool|freon|dingin|warm air|musty|bau apek|outdoor unit|indoor unit|compressor|kipas ac/.test(
      combined
    );

  // Case 1: Electrical hazard or MCB/outlet fault (without AC leak)
  if ((hasSparkOrBurning || hasElectricalContext) && !hasAcContext) {
    return finalizeFallbackTriage(
      {
        trade_category: "electrical",
        issue_summary: isId
          ? hasSparkOrBurning
            ? "Potensi Bahaya Percikan & Stop Kontak"
            : "Gangguan MCB Jeglek & Jalur Listrik"
          : hasSparkOrBurning
            ? "Electrical Socket & Spark Hazard"
            : "Tripping MCB & Circuit Fault",
        safety_alert: isId
          ? "Matikan MCB ruangan yang terdampak sekarang juga jika kering dan aman dijangkau. Jangan menyentuh stop kontak yang panas, basah, atau memercik sebelum Teknisi Kunjungan Terverifikasi memeriksa."
          : "Switch off the affected room MCB breaker immediately. Do not touch warm, wet, or sparking outlets before a verified electrician inspects.",
        symptom_checklist:
          symptoms.length > 0
            ? symptoms
            : isId
              ? hasSparkOrBurning
                ? ["Bau gosong atau percikan di stop kontak", "Jalur listrik berisiko"]
                : ["MCB sering turun saat beban menyala", "Stop kontak atau saklar bermasalah"]
              : hasSparkOrBurning
                ? ["Burning smell or sparks near outlet", "Unsafe branch circuit"]
                : ["Breaker trips under load", "Outlet or switch failure"],
        estimated_price_min: 150000,
        estimated_price_max: 350000,
        job_brief: isId
          ? hasSparkOrBurning
            ? "Kemungkinan penyebab: sambungan stop kontak longgar atau beban berlebih. Jangan menyentuh colokan atau membongkar panel; matikan MCB dan tunggu Teknisi Kunjungan Terverifikasi."
            : "Kemungkinan penyebab: beban jalur listrik berlebih, MCB aus, atau terminal longgar. Jangan membuka panel listrik sendiri; biarkan teknisi terverifikasi memeriksa."
          : hasSparkOrBurning
            ? "Critical outlet arcing or overheating risk. Needs immediate circuit isolation, terminal replacement, and insulation resistance check."
            : "Likely overloaded branch circuit, worn breaker, or loose socket terminal. Needs multimeter load test and component check.",
      },
      hasSparkOrBurning ? 95 : 75,
      isId
        ? hasSparkOrBurning
          ? [
              "Terlaporkan bau gosong, asap, atau percikan di dekat instalasi listrik",
              "Risiko langsung sengatan listrik dan kebakaran",
            ]
          : [
              "Terlaporkan gangguan jalur listrik atau MCB sering turun",
              "Potensi beban berlebih atau sambungan listrik longgar",
            ]
        : hasSparkOrBurning
          ? [
              "Reported burning smell, smoke, or sparks near electrical fixture",
              "Immediate fire and electric shock risk",
            ]
          : [
              "Reported circuit fault or tripping MCB breaker",
              "Potential overload or loose electrical terminal",
            ]
    );
  }

  // Case 2: Plumbing (leaking pipe, clogged sink/drain, broken faucet, pump)
  if (hasPlumbingContext && !hasAcContext) {
    const isClog = /clog|mampet|saluran|slow drain/.test(combined);
    const isPump = /pump|pompa/.test(combined);
    return finalizeFallbackTriage(
      {
        trade_category: "plumbing",
        issue_summary: isId
          ? isPump
            ? "Gangguan Tekanan & Motor Pompa Air"
            : isClog
              ? "Saluran Wastafel & Pembuangan Mampet"
              : "Kebocoran Pipa & Sambungan Keran"
          : isPump
            ? "Water Pump Pressure & Motor Issue"
            : isClog
              ? "Clogged Sink & Drain Line"
              : "Leaking Pipe & Faucet Joint",
        safety_alert: isClog
          ? null
          : isId
            ? "Tutup katup air terdekat atau kran utama dan lap genangan air agar menjauh dari perangkat listrik."
            : "Close the nearest angle stop valve or main water supply before clearing pooled water around electrical appliances.",
        symptom_checklist:
          symptoms.length > 0
            ? symptoms
            : isId
              ? isClog
                ? ["Air menggenang di wastafel atau saluran", "Aliran pembuangan lambat atau berbau"]
                : ["Tetesan terus-menerus di sambungan pipa atau keran", "Area bawah wastafel lembap"]
              : isClog
                ? ["Standing water in sink/drain", "Slow drainage or odor"]
                : ["Steady drip at pipe joint or faucet", "Damp under-sink area"],
        estimated_price_min: 120000,
        estimated_price_max: isPump ? 350000 : 250000,
        job_brief: isId
          ? isPump
            ? "Kemungkinan penyebab: saklar tekanan, kapasitor, atau udara terjebak di pompa air. Jangan membongkar motor pompa; matikan daya pompa dan tunggu pemeriksaan teknisi."
            : isClog
              ? "Kemungkinan penyebab: penumpukan lemak atau kotoran di saluran pembuangan. Jangan menuang cairan kimia keras; hindari memakai saluran sampai diperiksa spesialis."
              : "Kemungkinan penyebab: karet seal aus, cartridge keran rusak, atau sambungan PVC longgar. Tutup katup air dan lap genangan untuk mencegah kerusakan."
          : isPump
            ? "Suspected faulty pressure switch, capacitor, or air lock in household water pump. Recommend pressure & impeller check."
            : isClog
              ? "Suspected grease/debris blockage in P-trap or branch drain. Recommend mechanical snaking and seal inspection."
              : "Likely worn P-trap gasket, broken faucet cartridge, or loose PVC joint. Recommend seal replacement and leak test.",
      },
      isClog ? 20 : 45,
      isClog
        ? []
        : [
            isId
              ? isPump
                ? "Kedekatan motor pompa air listrik dengan air bertekanan"
                : "Kebocoran air aktif berpotensi menggenang dekat perangkat listrik"
              : isPump
                ? "Water pump motor and pressurized water proximity"
                : "Active water leak may pool near household electrical appliances",
          ]
    );
  }

  // Case 3: AC not cooling / musty smell / noisy outdoor unit (no water-near-socket)
  const hasLeakNearSocket =
    /socket|outlet|stopkontak|drip|dripping|leak|bocor|tetes/.test(combined) ||
    hasSparkOrBurning ||
    (description.trim() === "" && symptoms.length === 0);

  if (hasAcContext && !hasLeakNearSocket) {
    const isNoisy = /noise|noisy|berisik|vibrat|getar|rattle|loud/.test(combined);
    return finalizeFallbackTriage(
      {
        trade_category: "ac",
        issue_summary: isId
          ? isNoisy
            ? "Kipas AC & Unit Outdoor Berisik"
            : "AC Mengembuskan Angin Hangat & Bau Apek"
          : isNoisy
            ? "Noisy AC Fan & Outdoor Unit"
            : "AC Blowing Warm Air & Musty Odor",
        safety_alert: null,
        symptom_checklist:
          symptoms.length > 0
            ? symptoms
            : isId
              ? isNoisy
                ? ["Getaran keras dari kipas unit outdoor", "Dudukan atau bearing terasa tidak seimbang"]
                : ["AC mengeluarkan angin hangat", "Bau apek dari hembusan unit indoor"]
              : isNoisy
                ? ["Loud vibration from outdoor fan", "Unbalanced mounting/bearing"]
                : ["Unit blows warm air", "Musty odor from indoor vents"],
        estimated_price_min: 120000,
        estimated_price_max: 280000,
        job_brief: isId
          ? isNoisy
            ? "Kemungkinan penyebab: bearing kipas aus, braket longgar, atau benda menghalangi baling-baling outdoor. Jangan membuka casing unit; matikan AC sementara hingga diperiksa spesialis."
            : "Kemungkinan penyebab: koil evaporator berdebu, filter kotor, atau tekanan refrigeran berkurang. Jangan membongkar unit sendiri; matikan AC dan pilih Konsultan Teknis Online atau Teknisi Kunjungan Terverifikasi."
          : isNoisy
            ? "Likely worn fan bearing, loose bracket, or obstructed outdoor condenser blade. Recommend bracket tightening and fan check."
            : "Likely dusty evaporator coils, clogged filter, or low refrigerant pressure. Recommend chemical wash and pressure check.",
      },
      15,
      []
    );
  }

  // Case 4: AC leaking water near socket OR unclear generic fallback
  const isUnclearGeneric =
    !hasAcContext && !hasPlumbingContext && !hasElectricalContext && description.trim().length > 0;

  if (isUnclearGeneric) {
    const hasWaterOrSpark = hasSparkOrBurning || /wet|water|air|bocor/.test(combined);
    return finalizeFallbackTriage(
      {
        trade_category: "ac",
        issue_summary: isId
          ? "Penilaian Awal Perbaikan Rumah"
          : "Home Repair Pre-Visit Assessment",
        safety_alert: hasWaterOrSpark
          ? isId
            ? "Jauhkan air dari stop kontak dan matikan MCB terdekat sebelum pemeriksaan langsung."
            : "Keep water away from power outlets and turn off the nearby MCB breaker before any hands-on inspection."
          : null,
        symptom_checklist:
          symptoms.length > 0
            ? symptoms
            : isId
              ? ["Memerlukan pemeriksaan langsung di lokasi", "Foto pra-kunjungan terlampir"]
              : ["Visual inspection required on-site", "Pre-visit photo attached"],
        estimated_price_min: 120000,
        estimated_price_max: 280000,
        job_brief: isId
          ? `Catatan pemilik rumah: "${description.trim().slice(0, 140)}". Disarankan pemeriksaan oleh Teknisi Kunjungan Terverifikasi (biaya survei tetap Rp 35.000, dipotong dari penawaran yang disetujui).`
          : `Homeowner note: "${description.trim().slice(0, 140)}". Recommended verified on-site inspection (Rp 35,000 flat fee deducted from approved quote).`,
      },
      hasWaterOrSpark ? 50 : 20,
      hasWaterOrSpark
        ? [
            isId
              ? "Konteks perbaikan melibatkan air atau potensi risiko listrik"
              : "Unclear repair context involving water or potential electrical risk",
          ]
        : []
    );
  }

  const hasElectricalHazard =
    hasSparkOrBurning ||
    /socket|outlet|stopkontak/.test(combined) ||
    symptoms.length === 0;

  return finalizeFallbackTriage(
    {
      trade_category: "ac",
      issue_summary: isId ? "Unit Indoor AC Bocor Air" : "AC Indoor Unit Leaking",
      safety_alert: hasElectricalHazard
        ? isId
          ? "Air menetes dekat stop kontak dinding. Matikan MCB ruangan segera. Jangan membongkar unit AC sendiri."
          : "Water is leaking near a wall outlet. Turn off the room MCB breaker immediately. Do not open the AC unit yourself."
        : null,
      symptom_checklist:
        symptoms.length > 0
          ? symptoms
          : isId
            ? ["Air menetes dari unit indoor", "Dekat stop kontak / colokan listrik"]
            : [
                "Water dripping from indoor unit",
                "Near electrical outlet / socket",
              ],
      estimated_price_min: 150000,
      estimated_price_max: 300000,
      job_brief: isId
        ? "Kemungkinan penyebab: saluran pembuangan AC tersumbat atau koil membeku. Jangan membongkar unit sendiri; matikan MCB, lap genangan air, dan pesan Teknisi Kunjungan Terverifikasi."
        : "Likely clogged drain line or frozen coil. Symptoms: Dripping water + warm air.",
    },
    hasElectricalHazard ? 85 : 25,
    hasElectricalHazard
      ? [
          isId
            ? "Air menetes dekat stop kontak listrik atau kebocoran AC indoor yang belum aman"
            : "Water leaking near electrical outlet or unverified indoor AC leak",
        ]
      : []
  );
}

function formatShortRp(amount: number): string {
  return `Rp ${Math.max(0, Math.round(amount)).toLocaleString("en-US")}`;
}

export function getFallbackChatReply(
  message: string,
  pageContext?: Partial<HandyPageContextPayload>,
  appSnapshot?: Partial<HandyAppSnapshot>,
  locale: Locale = "en"
): {
  reply: string;
  suggestScan: boolean;
  suggestedAction?: HandySuggestedAction | null;
} {
  const isId = locale === "id";
  const q = message.toLowerCase().trim();
  const pathname = pageContext?.pathname || "";
  const techName = appSnapshot?.technicianName || "Pak Budi";
  const area = appSnapshot?.locationArea || "Depok";
  const minEst = appSnapshot?.estimatedMin || 150000;
  const maxEst = appSnapshot?.estimatedMax || 300000;
  const quoteTotal = appSnapshot?.quoteTotal || 185000;
  const quoteRem =
    appSnapshot?.quoteRemaining ?? Math.max(0, quoteTotal - 35000);

  const actionIfOther = (label: string, href: string): HandySuggestedAction | null =>
    pathname === href ? null : { label, href };

  if (isId) {
    if (/weather|cuaca|crypto|bitcoin|recipe|resep|homework|pr matematika|movie|film|football|politik|joke/.test(q)) {
      return {
        reply:
          "Saya Handy, fokus membantu perbaikan rumah dan fitur ToolMate (AC, saluran air, kelistrikan, cek keamanan, dan perlindungan pembayaran). Ceritakan kendala di rumah Anda atau pindai foto di menu Pindai.",
        suggestScan: pathname !== "/scan",
        suggestedAction: actionIfOther("Pindai Foto Masalah", "/scan"),
      };
    }
    if (/plumb|pipe|pipa|sink|faucet|mampet|keran|pompa/.test(q)) {
      return {
        reply:
          "Kemungkinan penyebabnya meliputi karet seal aus, sambungan longgar, atau saluran tersumbat. Jangan memaksa sambungan atau menuang bahan kimia keras; tutup katup air terdekat dan lap genangan agar aman. Pindai foto di Pindai untuk cek keamanan dan memilih Konsultan Teknis Online (Rp 15.000) atau Teknisi Kunjungan Terverifikasi (Rp 35.000).",
        suggestScan: pathname !== "/scan",
        suggestedAction: actionIfOther("Pindai Foto Masalah", "/scan"),
      };
    }
    if (/warm air|not cooling|kurang dingin|tidak dingin|leaking|bocor|dripping|menetes|noisy|berisik|ac unit|my ac|ac saya|ac kamar/.test(q)) {
      return {
        reply:
          "Kemungkinan penyebabnya meliputi saluran pembuangan tersumbat, koil berdebu, atau komponen kipas yang aus. Jangan membongkar casing atau memperbaiki sendiri; matikan unit dan lap genangan air dari colokan, lalu pindai foto di Pindai untuk memilih Konsultan Teknis Online (Rp 15.000) atau Teknisi Kunjungan Terverifikasi (Rp 35.000).",
        suggestScan: pathname !== "/scan",
        suggestedAction: actionIfOther("Pindai Foto Masalah", "/scan"),
      };
    }
    if (/escrow|rp 35|35,000|35\.000|35k|protected|perlindungan|cara kerja/.test(q)) {
      return {
        reply:
          "ToolMate memakai perlindungan pembayaran 2 tahap: biaya survei tetap Rp 35.000 dibayar di awal, lalu Anda meninjau penawaran rinci di lokasi (Rp 35.000 dipotong bila disetujui) dan dana baru diteruskan setelah perbaikan selesai dengan jaminan 48 jam.",
        suggestScan: pathname === "/home",
        suggestedAction: actionIfOther("Pindai Foto Masalah", "/scan"),
      };
    }
    return {
      reply:
        "Saya dapat membantu mengenali kemungkinan penyebab awal, hal yang dilarang dilakukan, dan langkah pengamanan sementara, serta menjelaskan fitur ToolMate. Pindai foto masalah untuk cek keamanan sebelum memilih Konsultan Teknis Online (Rp 15.000) atau Teknisi Kunjungan Terverifikasi (Rp 35.000).",
      suggestScan: pathname === "/home",
      suggestedAction:
        pathname === "/home" ? actionIfOther("Pindai Foto Masalah", "/scan") : null,
    };
  }

  // 1. Polite off-topic guardrail
  if (
    /weather|cuaca|crypto|bitcoin|recipe|resep|homework|pr matematika|movie|film|football|politik|joke/.test(
      q
    )
  ) {
    return {
      reply:
        "I'm Handy, focused specifically on home repairs and ToolMate bookings in your area (AC, plumbing, electrical, safety checks, and payment protection). Tell me what needs fixing at home or snap a quick photo and I'll help right away!",
      suggestScan: pathname !== "/scan",
      suggestedAction: actionIfOther("Scan Issue Photo", "/scan"),
    };
  }

  // 2. Immediate emergency safety cases (sparks, MCB, gas, wet socket)
  if (
    /mcb|breaker|spark|gosong|percikan|burning smell|short circuit|korslet|gas leak|bau gas|stopkontak|wall outlet|socket/.test(
      q
    )
  ) {
    const isGas = /gas/.test(q);
    return {
      reply: isGas
        ? "If you smell gas, shut off the cylinder regulator valve, open all doors and windows, and do NOT flip light switches or ignite any flame. Step outside first, then call for help once the area is ventilated."
        : "Safety first: switch off the room MCB breaker from your main panel right away and avoid touching wet walls, plugs, or outlets. Let a KTP-verified technician inspect the unit and wiring once the circuit is safely off.",
      suggestScan: pathname !== "/scan",
      suggestedAction:
        pathname === "/scan" || pathname === "/diagnosis"
          ? actionIfOther("Find Verified Technicians", "/technicians")
          : actionIfOther("Check Safety in Scan", "/scan"),
    };
  }

  // 3. Rebook & fallback flow
  if (
    /again|mas andi|rebook|doesn't reply|15m|15 min|miss the 15m|timer/.test(q)
  ) {
    if (pathname.startsWith("/tech")) {
      return {
        reply:
          "If a technician misses the 15-minute response window, the booking automatically routes to 1-Tap Rebook so the customer isn't left waiting—with zero penalty to the customer and your schedule slot stays clean.",
        suggestScan: false,
        suggestedAction: actionIfOther("Open My Schedule", "/tech/schedule"),
      };
    }
    return {
      reply: `You never pay Rp 35,000 twice. If ${techName} declines or doesn't reply within 15 minutes, 1-Tap Rebook carries your Rp 35,000 fee and Job Brief straight to another nearby verified pro (or you can cancel for a full instant refund).`,
      suggestScan: false,
      suggestedAction: actionIfOther("Open 1-Tap Rebook", "/bookings/fallback"),
    };
  }

  // 4. Decline quote & Mandatory Inspection Report
  if (
    /decline|inspection report|report required|receive my rp 35|upload|photo should i upload/.test(
      q
    )
  ) {
    if (pathname.startsWith("/tech/inspection-report") || pathname.startsWith("/tech")) {
      return {
        reply:
          "When a homeowner declines a repair quote, uploading 1 clear photo of the opened/damaged unit plus your root-cause diagnosis submits your handover report for homeowner review to release the Rp 35,000 inspection fee.",
        suggestScan: false,
        suggestedAction: actionIfOther(
          "Open Inspection Report",
          "/tech/inspection-report"
        ),
      };
    }
    return {
      reply: `You're never forced to approve a quote. If you decline, ${techName} must upload 1 opened-unit photo and a Verified Inspection Report before receiving the Rp 35,000 inspection fee—so you still keep an honest diagnosis.`,
      suggestScan: false,
      suggestedAction: null,
    };
  }

  // 5. Quote fairness, deduction & remaining balance
  if (
    /quote|fair|deduct|remaining|extra spare part/.test(q) ||
    (pathname === "/bookings/quote" && /harga|biaya/.test(q))
  ) {
    return {
      reply: `Your ${formatShortRp(quoteTotal)} itemized quote is within my ${formatShortRp(minEst)}–${formatShortRp(maxEst)} ${area} estimate. Because you already paid Rp 35,000 for inspection, only ${formatShortRp(quoteRem)} remaining is held safely—and work only starts after you approve.`,
      suggestScan: false,
      suggestedAction: actionIfOther("Review Quote", "/bookings/quote"),
    };
  }

  // 6. Dispute / auto-release / withdraw / after completion
  if (
    /auto-release|48|payout paused|dispute|still leaking|report an issue|withdraw|verified review|appears later|book another/.test(
      q
    )
  ) {
    if (/withdraw|paused|during review/.test(q)) {
      return {
        reply:
          "While an issue is under review, the payout stays completely paused so your payment is safe. Our team checks your report and photo evidence—and if it's resolved on-site, you can tap Withdraw Report anytime.",
        suggestScan: false,
        suggestedAction: null,
      };
    }
    if (/verified review|later|another/.test(q)) {
      return {
        reply:
          "Verified Reviews can only be submitted after a completed job finishes, keeping ratings 100% authentic. If an issue pops up within 7 days after release, use Need Help or scan a new photo for another booking.",
        suggestScan: true,
        suggestedAction: actionIfOther("Scan Another Issue", "/scan"),
      };
    }
    return {
      reply:
        "After completion, you get a 48-hour protection window to test the repair before payment auto-releases. If the AC is still leaking or anything feels wrong, tap Report an Issue right away to freeze payout.",
      suggestScan: false,
      suggestedAction: actionIfOther("View Completion Screen", "/bookings/complete"),
    };
  }

  // 7. Address privacy, verification, role switch & Sandbox QRIS
  if (
    /address|private|ktp|3-layer|verified|switch demo|sandbox|real money/.test(q)
  ) {
    if (/sandbox|real money/.test(q)) {
      return {
        reply:
          "No real money is charged here. Checkout runs in test payment mode so you can try booking protection safely. Confirming payment holds Rp 35,000 and sends your booking request.",
        suggestScan: false,
        suggestedAction: null,
      };
    }
    if (/switch/.test(q)) {
      return {
        reply:
          "Use the Switch Role control on Profile to jump between Homeowner Rani and Technician Pak Budi while keeping all booking state synced.",
        suggestScan: false,
        suggestedAction: actionIfOther("Open Profile Switcher", "/profile"),
      };
    }
    if (/address|private/.test(q)) {
      return {
        reply:
          "Your exact street address stays locked and hidden until the technician accepts your booking—and you can toggle this privacy lock anytime under Account & Safety in Profile.",
        suggestScan: false,
        suggestedAction: actionIfOther("Check Privacy Settings", "/profile"),
      };
    }
    return {
      reply:
        "ToolMate uses 3-layer verification: Government KTP identity check, hands-on trade skill & portfolio vetting, and closed-loop Verified Reviews from real completed bookings only.",
      suggestScan: false,
      suggestedAction: actionIfOther("Browse Verified Techs", "/technicians"),
    };
  }

  // 8. Tech schedule & travel buffer
  if (/travel|buffer|30m|block slot|offline job|weekly default|hours/.test(q)) {
    return {
      reply:
        "ToolMate automatically places a 30-minute travel buffer between 2-hour booking blocks so you're never double-booked across your service area. Tap any open slot on My Schedule to block offline jobs, or edit Weekly Default Hours anytime.",
      suggestScan: false,
      suggestedAction: actionIfOther("Manage Schedule", "/tech/schedule"),
    };
  }

  // 9. Photo tips, urgent symptoms, unknown cause & cancel/refund
  if (/clear repair photo|urgent|don't know|cause|see my photo/.test(q)) {
    return {
      reply:
        "Take a well-lit photo showing both the appliance and nearby wall sockets or pipes, then check any matching symptoms—even if you're unsure of the root cause. Your photo and Job Brief attach automatically so the technician arrives prepared.",
      suggestScan: pathname !== "/scan",
      suggestedAction: actionIfOther("Go to Scan", "/scan"),
    };
  }

  if (/cancel|refund/.test(q)) {
    return {
      reply:
        "If you cancel before the technician starts an approved repair, your Rp 35,000 deposit stays protected—and if a tech declines or times out within 15 minutes, you can take a full instant refund or 1-Tap Rebook.",
      suggestScan: false,
      suggestedAction: null,
    };
  }

  // 10. Payment protection & Rp 35,000 fee general explanation
  if (/escrow|rp 35|35,000|35k|protected|how does toolmate work/.test(q)) {
    return {
      reply:
        "ToolMate uses 2-stage payment protection: you pay a flat Rp 35,000 inspection fee first, review an itemized quote on-site (Rp 35k is deducted if approved), and funds only release after you confirm the repair—backed by a 48-hour protection window.",
      suggestScan: pathname === "/home",
      suggestedAction: actionIfOther("Scan an Issue", "/scan"),
    };
  }

  // 11. Pricing, plumbing, electrical & duration estimates
  if (/plumb|pipe|pipa|sink|faucet|mampet|keran|pompa/.test(q)) {
    return {
      reply:
        "Possible causes include a worn seal, loose joint, or drain blockage. Do not force fittings or pour harsh chemicals; shut the nearest water valve and wipe pooled water to keep the area safe. Typical repairs range around Rp 120,000 – Rp 250,000—scan a photo in Scan to check safety and connect with a specialist.",
      suggestScan: pathname !== "/scan",
      suggestedAction: actionIfOther("Scan Plumbing Issue", "/scan"),
    };
  }

  if (/warm air|not cooling|kurang dingin|tidak dingin|leaking|bocor|dripping|menetes|noisy|berisik|ac unit|my ac|ac saya/.test(q)) {
    return {
      reply:
        "Possible causes include a clogged drain line, dusty coils, or worn fan parts. Do not open the casing or attempt a DIY repair; switch off the unit, wipe standing water away from outlets, and scan a photo in Scan to unlock Online Tech Consultant (Rp 15,000) or On-Site Verified Pro (Rp 35,000).",
      suggestScan: pathname !== "/scan",
      suggestedAction: actionIfOther("Scan Issue Photo", "/scan"),
    };
  }

  if (/cost|price|how much|biaya|estimat|long|time|take|slot/.test(q)) {
    return {
      reply: `In ${area}, AC leak repairs typically range around ${formatShortRp(minEst)} – ${formatShortRp(maxEst)} and take 45–90 minutes on-site. Your Rp 35,000 flat inspection fee is deducted automatically if you approve the itemized quote.`,
      suggestScan: pathname !== "/scan" && pathname !== "/diagnosis",
      suggestedAction:
        pathname === "/home"
          ? actionIfOther("Scan Issue Photo", "/scan")
          : actionIfOther("Find Technicians", "/technicians"),
    };
  }

  return {
    reply:
      "I can help check home repair safety hazards, explain local pricing ranges, or walk you through 2-stage payment protection, 1-Tap Rebook, and quote approvals. Try one of the quick questions above or ask about your current screen!",
    suggestScan: pathname === "/home",
    suggestedAction:
      pathname === "/home" ? actionIfOther("Scan Issue Photo", "/scan") : null,
  };
}
