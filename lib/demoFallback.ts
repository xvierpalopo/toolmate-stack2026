import type { HandyTriageResult, TradeCategory } from "@/types/database";

export const DEMO_USERS = {
  homeowner: {
    id: "11111111-1111-4111-8111-111111111101",
    role: "homeowner" as const,
    name: "Rani",
    initials: "R",
    subtitle: "Renter • Kukusan, Depok",
    locationLabel: "Kukusan, Depok",
    fullAddress: "Jl. Kukusan Raya No. 18, Beji, Depok",
    email: "rani.demo@toolmate.id",
  },
  technician: {
    id: "11111111-1111-4111-8111-111111111102",
    role: "technician" as const,
    name: "Pak Budi",
    initials: "PB",
    subtitle: "AC Specialist • KTP Verified",
    locationLabel: "Margonda, Depok",
    email: "budi@toolmate.demo",
  },
};

export interface TechnicianSlotView {
  id: string;
  label: string;
  slot_start: string;
  slot_end: string;
  is_locked: boolean;
  travel_buffer_minutes: number;
}

export interface TechnicianDirectoryItem {
  id: string;
  user_id: string;
  name: string;
  initials: string;
  trade_category: TradeCategory;
  specialty: string;
  is_verified: boolean;
  rating: number;
  jobs_count: number;
  distance_km: number;
  area: string;
  base_inspection_fee: number;
  inspection_fee: number;
  map_pin: { x: number; y: number };
  slots: TechnicianSlotView[];
}

export const FALLBACK_TECHNICIANS: TechnicianDirectoryItem[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    user_id: "11111111-1111-4111-8111-111111111102",
    name: "Pak Budi",
    initials: "PB",
    trade_category: "ac",
    specialty: "AC Specialist",
    is_verified: true,
    rating: 4.9,
    jobs_count: 42,
    distance_km: 1.2,
    area: "Margonda, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 132, y: 52 },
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
    rating: 4.8,
    jobs_count: 35,
    distance_km: 2.4,
    area: "Pondok Cina, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 268, y: 151 },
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
    id: "tech-ac-reza",
    user_id: "11111111-1111-4111-8111-111111111108",
    name: "Bang Reza",
    initials: "BR",
    trade_category: "ac",
    specialty: "AC Technician",
    is_verified: true,
    rating: 4.8,
    jobs_count: 29,
    distance_km: 3.1,
    area: "Beji, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 186, y: 205 },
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
    rating: 4.85,
    jobs_count: 31,
    distance_km: 1.5,
    area: "Beji, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 145, y: 68 },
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
    rating: 4.75,
    jobs_count: 24,
    distance_km: 2.8,
    area: "Kukusan, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 246, y: 148 },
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
    rating: 4.95,
    jobs_count: 51,
    distance_km: 1.4,
    area: "Cinere, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 136, y: 60 },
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
    rating: 4.8,
    jobs_count: 27,
    distance_km: 2.9,
    area: "Pondok Cina, Depok",
    base_inspection_fee: 35000,
    inspection_fee: 35000,
    map_pin: { x: 256, y: 158 },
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
];

export const DEFAULT_TRIAGE_RESULT: HandyTriageResult = {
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
};

export function getFallbackTriageResult(
  description: string,
  symptoms: string[] = []
): HandyTriageResult {
  const combined = `${description} ${symptoms.join(" ")}`.toLowerCase();

  if (
    combined.includes("pipe") ||
    combined.includes("sink") ||
    combined.includes("faucet") ||
    combined.includes("toilet") ||
    combined.includes("plumb")
  ) {
    return {
      trade_category: "plumbing",
      issue_summary: "Under-Sink Pipe & Joint Leak",
      safety_alert:
        "Shut off the main water valve under the sink before mopping to prevent water damage.",
      symptom_checklist:
        symptoms.length > 0
          ? symptoms
          : ["Steady water drip at pipe joint", "Damp cabinet base"],
      estimated_price_min: 120000,
      estimated_price_max: 250000,
      job_brief:
        "Likely worn P-trap gasket or loose PVC elbow joint. Recommend seal replacement and pressure test.",
    };
  }

  if (
    combined.includes("mcb") ||
    combined.includes("breaker") ||
    combined.includes("spark") ||
    combined.includes("wiring") ||
    combined.includes("outlet") ||
    combined.includes("electric")
  ) {
    const isAcRelated = combined.includes("ac") || combined.includes("cool");
    if (!isAcRelated) {
      return {
        trade_category: "electrical",
        issue_summary: "Tripping Circuit & Outlet Fault",
        safety_alert:
          "Do not reset a repeatedly tripping breaker or touch warm wall outlets. Keep the zone dry and unpowered.",
        symptom_checklist:
          symptoms.length > 0
            ? symptoms
            : ["Breaker trips under load", "Warm wall outlet"],
        estimated_price_min: 150000,
        estimated_price_max: 350000,
        job_brief:
          "Likely loose terminal connection or overloaded branch circuit. Needs multimeter load test and terminal replacement.",
      };
    }
  }

  const hasElectricalHazard =
    combined.includes("socket") ||
    combined.includes("outlet") ||
    combined.includes("spark") ||
    combined.includes("burning") ||
    symptoms.length === 0;

  return {
    trade_category: "ac",
    issue_summary: "AC Indoor Unit Leaking",
    safety_alert: hasElectricalHazard
      ? "Water is leaking near a wall outlet. Turn off the room MCB breaker immediately. Do not open the AC unit yourself."
      : null,
    symptom_checklist:
      symptoms.length > 0
        ? symptoms
        : [
            "Water dripping from indoor unit",
            "Near electrical outlet / socket",
          ],
    estimated_price_min: 150000,
    estimated_price_max: 300000,
    job_brief:
      "Likely clogged drain line or frozen coil. Symptoms: Dripping water + warm air.",
  };
}

export function getFallbackChatReply(message: string): {
  reply: string;
  suggestScan: boolean;
} {
  const q = message.toLowerCase();

  if (q.includes("escrow")) {
    return {
      reply:
        "ToolMate holds your Rp 35,000 inspection fee and repair payment safely in Escrow. Funds are only released after the repair is done and you confirm completion—or auto-released after 48 hours if no issue is reported.",
      suggestScan: false,
    };
  }

  if (q.includes("cost") || q.includes("price") || q.includes("how much")) {
    return {
      reply:
        "In Depok, AC leak repairs usually range around Rp 150,000 – Rp 300,000 depending on parts (your Rp 35,000 inspection fee is deducted if you approve the quote). Want me to inspect a photo for a closer estimate?",
      suggestScan: true,
    };
  }

  if (q.includes("long") || q.includes("time") || q.includes("take")) {
    return {
      reply:
        "Usually 45–90 mins on-site! In Depok, AC leak repairs range around Rp 150,000 – Rp 300,000 depending on parts. Want me to inspect a photo for a closer estimate?",
      suggestScan: true,
    };
  }

  return {
    reply:
      "I can help check safety hazards and give a fair Depok price range before you book. Snap or upload a quick photo so I can prepare a Pre-Visit Job Brief for your technician.",
    suggestScan: true,
  };
}
