import type { TradeCategory, VerificationProfile } from "@/types/database";
import {
  MULTI_REGION_REVIEWS_BY_TECH_ID,
  MULTI_REGION_VERIFICATION_BY_TECH_ID,
} from "@/lib/multiRegionPros";

export interface TechnicianCustomerReview {
  id: string;
  reviewerName: string;
  area: string;
  rating: number;
  dateLabel: string;
  tags: string[];
  comment: string;
}

export interface TechnicianTrustBundle {
  verification_tier: number;
  verification_profile: VerificationProfile;
}

/**
 * Returns a realistic, specific formal certification badge (e.g. BNSP / BLK / AKLI)
 * only when the technician holds that credential. Returns null otherwise.
 */
export function getTechnicianCertificationBadge(
  profile?: VerificationProfile | null
): string | null {
  const tier2 = profile?.tier2_competency;
  if (!tier2) return null;
  const label = (tier2.certificate_label || "").trim();
  if (tier2.bnsp_certified || /\bBNSP\b/i.test(label)) {
    return "BNSP Certified";
  }
  if (/\bBLK\b/i.test(label)) {
    return "BLK Certified";
  }
  if (/\bAKLI\b/i.test(label)) {
    return "AKLI Certified";
  }
  return null;
}

/**
 * Normalizes stored or badge certification labels consistently across /admin
 * (e.g. "BNSP" -> "BNSP Certified") while preserving "None" for uncertified profiles.
 */
export function normalizeCertificationLabel(raw?: string | null): string {
  const cleaned = (raw || "").trim();
  if (!cleaned || /^none$/i.test(cleaned)) {
    return "None";
  }
  if (/^bnsp(\s+certified)?$/i.test(cleaned)) {
    return "BNSP Certified";
  }
  if (/^blk(\s+certified)?$/i.test(cleaned)) {
    return "BLK Certified";
  }
  if (/^akli(\s+certified)?$/i.test(cleaned)) {
    return "AKLI Certified";
  }
  return cleaned;
}

export const PILOT_VERIFICATION_BY_TECH_ID: Record<string, TechnicianTrustBundle> = {
  "22222222-2222-4222-8222-222222222201": {
    verification_tier: 3,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: "Margonda, Depok",
        verified_at: "2026-01-12T08:30:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: [
          "Manifold Gauge R32/R410A",
          "Clamp Meter Digital",
          "High-Pressure AC Jet Cleaner",
          "Vacuum Pump 1/4 HP",
        ],
        local_vouch_source:
          "Ketua RT 04/RW 07 Kemiri Muka & Pengelola Kos Wisma Margonda",
        trade_screening_score: 94,
        trade_screening_passed: true,
        bnsp_certified: true,
        certificate_label: "BNSP Teknisi Tata Udara Level II",
      },
      tier3_track_record: {
        completed_jobs: 42,
        dispute_free_rate: 98.5,
        avg_response_minutes: 6,
      },
    },
  },
  "22222222-2222-4222-8222-222222222202": {
    verification_tier: 3,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: "Pondok Cina, Depok",
        verified_at: "2026-01-18T09:15:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: [
          "Manifold Gauge Dual",
          "Thermometer Infrared",
          "Flaring & Swaging Kit",
          "AC Steam Cover",
        ],
        local_vouch_source:
          "Pengelola Kos Graha UI Pondok Cina & Toko Sparepart AC Sejuk Depok",
        trade_screening_score: 91,
        trade_screening_passed: true,
        bnsp_certified: false,
        certificate_label: "BLK Kota Depok — Pelatihan Servis AC Split",
      },
      tier3_track_record: {
        completed_jobs: 35,
        dispute_free_rate: 97.1,
        avg_response_minutes: 8,
      },
    },
  },
  "22222222-2222-4222-8222-222222222203": {
    verification_tier: 3,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: "Beji, Depok",
        verified_at: "2026-01-20T10:00:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: [
          "Pipe Wrench 14-inch",
          "Drain Auger / Spiral 10m",
          "PPR Pipe Welder",
          "Water Pressure Gauge",
        ],
        local_vouch_source:
          "Pengurus RW 03 Tanah Baru & TB Bangunan Jaya Beji",
        trade_screening_score: 92,
        trade_screening_passed: true,
        bnsp_certified: true,
        certificate_label: "BNSP Pelaksana Lapangan Pekerjaan Plambing",
      },
      tier3_track_record: {
        completed_jobs: 31,
        dispute_free_rate: 96.8,
        avg_response_minutes: 9,
      },
    },
  },
  "22222222-2222-4222-8222-222222222204": {
    verification_tier: 3,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: "Kukusan, Depok",
        verified_at: "2026-02-02T07:45:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: [
          "PVC Pipe Cutter",
          "Flexible Drain Snake 5m",
          "Sealant & Teflon Kit",
          "Submersible Test Pump",
        ],
        local_vouch_source:
          "Ketua RT 02/RW 05 Kukusan Teknik & 3 Pemilik Kos Kukel",
        trade_screening_score: 88,
        trade_screening_passed: true,
        bnsp_certified: false,
        certificate_label: null,
      },
      tier3_track_record: {
        completed_jobs: 24,
        dispute_free_rate: 95.8,
        avg_response_minutes: 7,
      },
    },
  },
  "22222222-2222-4222-8222-222222222205": {
    verification_tier: 3,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: "Cinere, Depok",
        verified_at: "2026-01-09T08:00:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: [
          "True-RMS Digital Multimeter",
          "Insulation Resistance Tester (Megger)",
          "Insulated VDE Screwdriver Set",
          "Non-Contact Voltage Detector",
        ],
        local_vouch_source:
          "Paguyuban Teknisi Listrik Cinere & Ketua RW 06 Gandul",
        trade_screening_score: 96,
        trade_screening_passed: true,
        bnsp_certified: true,
        certificate_label:
          "BNSP Teknisi Instalasi Pemanfaatan Tenaga Listrik",
      },
      tier3_track_record: {
        completed_jobs: 51,
        dispute_free_rate: 99.2,
        avg_response_minutes: 5,
      },
    },
  },
  "22222222-2222-4222-8222-222222222206": {
    verification_tier: 3,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: "Pondok Cina, Depok",
        verified_at: "2026-02-05T11:20:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: [
          "Digital Clamp Meter",
          "Earth Loop / Socket Tester",
          "Crimping Ferrule & Lug Kit",
          "Thermal Spot Checker",
        ],
        local_vouch_source:
          "Bengkel Dinamo & Panel Listrik Margonda & Pengelola Kos Pocin",
        trade_screening_score: 90,
        trade_screening_passed: true,
        bnsp_certified: false,
        certificate_label: "BLK Pasar Rebo — Instalasi Listrik Bangunan",
      },
      tier3_track_record: {
        completed_jobs: 27,
        dispute_free_rate: 96.3,
        avg_response_minutes: 10,
      },
    },
  },
  "22222222-2222-4222-8222-222222222225": {
    verification_tier: 3,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: "Beji, Depok",
        verified_at: "2026-02-08T09:00:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: [
          "Manifold Gauge R32",
          "AC Jet Washer",
          "Digital Clamp Meter",
        ],
        local_vouch_source: "Pengelola Kos Beji Timur & Bengkel AC Depok",
        trade_screening_score: 89,
        trade_screening_passed: true,
        bnsp_certified: false,
        certificate_label: null,
      },
      tier3_track_record: {
        completed_jobs: 29,
        dispute_free_rate: 96.5,
        avg_response_minutes: 9,
      },
    },
  },
  ...MULTI_REGION_VERIFICATION_BY_TECH_ID,
};

function isPopulatedProfile(value: unknown): value is VerificationProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const rec = value as Record<string, unknown>;
  return Boolean(
    rec.tier1_identity && rec.tier2_competency && rec.tier3_track_record
  );
}

export function resolveTechnicianVerification(
  techId: string,
  dbTier?: number | null,
  dbProfile?: unknown,
  fallbackArea?: string | null,
  fallbackJobsCount?: number | null
): TechnicianTrustBundle {
  const preset = PILOT_VERIFICATION_BY_TECH_ID[techId];
  const tier =
    typeof dbTier === "number" && dbTier >= 1 && dbTier <= 3
      ? dbTier
      : preset?.verification_tier ?? 3;

  if (isPopulatedProfile(dbProfile)) {
    const t1 = dbProfile.tier1_identity;
    const t2 = dbProfile.tier2_competency;
    const t3 = dbProfile.tier3_track_record;
    return {
      verification_tier: tier,
      verification_profile: {
        tier1_identity: {
          ktp_verified: Boolean(t1.ktp_verified),
          domicile_area:
            typeof t1.domicile_area === "string" && t1.domicile_area.trim()
              ? t1.domicile_area
              : fallbackArea?.trim() || "Local Service Area",
          verified_at:
            typeof t1.verified_at === "string"
              ? t1.verified_at
              : "2026-01-15T08:00:00Z",
        },
        tier2_competency: {
          tool_kit_verified: Boolean(t2.tool_kit_verified),
          tool_kit_items: Array.isArray(t2.tool_kit_items)
            ? t2.tool_kit_items.map(String)
            : ["Standard Trade Tool Kit"],
          local_vouch_source:
            typeof t2.local_vouch_source === "string"
              ? t2.local_vouch_source
              : "Verified Trade Skill & Community Reference",
          trade_screening_score: Number(t2.trade_screening_score ?? 88),
          trade_screening_passed: Boolean(t2.trade_screening_passed),
          bnsp_certified: Boolean(t2.bnsp_certified),
          certificate_label:
            typeof t2.certificate_label === "string"
              ? t2.certificate_label
              : null,
        },
        tier3_track_record: {
          completed_jobs: Number(t3.completed_jobs ?? fallbackJobsCount ?? 0),
          dispute_free_rate: Number(t3.dispute_free_rate ?? 96.0),
          avg_response_minutes: Number(t3.avg_response_minutes ?? 10),
        },
      },
    };
  }

  if (preset) {
    return {
      verification_tier: tier,
      verification_profile: preset.verification_profile,
    };
  }

  return {
    verification_tier: tier,
    verification_profile: {
      tier1_identity: {
        ktp_verified: true,
        domicile_area: fallbackArea?.trim() || "Local Service Area",
        verified_at: "2026-01-15T08:00:00Z",
      },
      tier2_competency: {
        tool_kit_verified: true,
        tool_kit_items: ["Standard Trade Tool Kit"],
        local_vouch_source: "Verified Trade Skill & Community Reference",
        trade_screening_score: 88,
        trade_screening_passed: true,
        bnsp_certified: false,
        certificate_label: null,
      },
      tier3_track_record: {
        completed_jobs: Number(fallbackJobsCount ?? 0),
        dispute_free_rate: 96.0,
        avg_response_minutes: 10,
      },
    },
  };
}

export const PILOT_REVIEWS_BY_TECH_ID: Record<
  string,
  TechnicianCustomerReview[]
> = {
  "22222222-2222-4222-8222-222222222201": [
    {
      id: "rev-budi-1",
      reviewerName: "Nadia P.",
      area: "Kukusan, Depok",
      rating: 5,
      dateLabel: "4 days ago",
      tags: ["Transparent Price", "Clean Work"],
      comment:
        "Cleared the clogged AC drain line fast and showed the sludge before flushing. Final price matched the quote.",
    },
    {
      id: "rev-budi-2",
      reviewerName: "Dimas R.",
      area: "Margonda, Depok",
      rating: 5,
      dateLabel: "2 weeks ago",
      tags: ["On Time", "Clear Explanation"],
      comment:
        "Arrived right on slot, tested the outdoor capacitor with his meter, and did not push unnecessary freon refills.",
    },
  ],
  "22222222-2222-4222-8222-222222222202": [
    {
      id: "rev-andi-1",
      reviewerName: "Sari W.",
      area: "Pondok Cina, Depok",
      rating: 5,
      dateLabel: "1 week ago",
      tags: ["Clean Work", "Friendly"],
      comment:
        "Brought a full AC wash cover so the bedroom wall stayed completely dry. Cooling returned immediately.",
    },
    {
      id: "rev-andi-2",
      reviewerName: "Farhan K.",
      area: "UI Campus Area, Depok",
      rating: 5,
      dateLabel: "3 weeks ago",
      tags: ["Transparent Price", "On Time"],
      comment:
        "Fixed a noisy outdoor fan bracket and walked me through each part cost before starting.",
    },
  ],
  "22222222-2222-4222-8222-222222222225": [
    {
      id: "rev-reza-1",
      reviewerName: "Aulia M.",
      area: "Beji, Depok",
      rating: 5,
      dateLabel: "1 week ago",
      tags: ["On Time", "Clean Work"],
      comment:
        "Quick indoor coil wash and drain check. Neat cleanup after the job.",
    },
    {
      id: "rev-reza-2",
      reviewerName: "Bagas T.",
      area: "Kukusan, Depok",
      rating: 5,
      dateLabel: "3 weeks ago",
      tags: ["Transparent Price"],
      comment:
        "Honest check-up and no surprise add-ons. Would book again.",
    },
  ],
  "22222222-2222-4222-8222-222222222203": [
    {
      id: "rev-agus-1",
      reviewerName: "Rina H.",
      area: "Beji, Depok",
      rating: 5,
      dateLabel: "5 days ago",
      tags: ["Clean Work", "Transparent Price"],
      comment:
        "Replaced the cracked under-sink P-trap and pressure-tested the joint until completely dry.",
    },
    {
      id: "rev-agus-2",
      reviewerName: "Hendra S.",
      area: "Kukusan, Depok",
      rating: 5,
      dateLabel: "2 weeks ago",
      tags: ["On Time", "Clear Explanation"],
      comment:
        "Unclogged our kitchen drain with a proper auger and showed how to prevent grease buildup.",
    },
  ],
  "22222222-2222-4222-8222-222222222204": [
    {
      id: "rev-dedi-1",
      reviewerName: "Putri A.",
      area: "Kukusan, Depok",
      rating: 5,
      dateLabel: "1 week ago",
      tags: ["Friendly", "Transparent Price"],
      comment:
        "Fixed our leaking bathroom faucet cartridge in under 30 minutes. Fair labor rate.",
    },
    {
      id: "rev-dedi-2",
      reviewerName: "Yoga N.",
      area: "Beji, Depok",
      rating: 5,
      dateLabel: "3 weeks ago",
      tags: ["On Time"],
      comment:
        "Diagnosed the water pump pressure switch cleanly and tested flow before leaving.",
    },
  ],
  "22222222-2222-4222-8222-222222222205": [
    {
      id: "rev-rizal-1",
      reviewerName: "Fajar B.",
      area: "Cinere, Depok",
      rating: 5,
      dateLabel: "3 days ago",
      tags: ["Clear Explanation", "Clean Work"],
      comment:
        "Found the loose MCB terminal that kept tripping our bedroom circuit. Tested insulation safely with his meter.",
    },
    {
      id: "rev-rizal-2",
      reviewerName: "Maya L.",
      area: "Margonda, Depok",
      rating: 5,
      dateLabel: "2 weeks ago",
      tags: ["On Time", "Transparent Price"],
      comment:
        "Replaced a scorched wall outlet and verified grounding across the room. Very thorough.",
    },
  ],
  "22222222-2222-4222-8222-222222222206": [
    {
      id: "rev-yusuf-1",
      reviewerName: "Kevin D.",
      area: "Pondok Cina, Depok",
      rating: 5,
      dateLabel: "6 days ago",
      tags: ["On Time", "Transparent Price"],
      comment:
        "Sorted out our overloaded kitchen breaker and labeled the panel switches clearly.",
    },
    {
      id: "rev-yusuf-2",
      reviewerName: "Lina S.",
      area: "Kukusan, Depok",
      rating: 5,
      dateLabel: "3 weeks ago",
      tags: ["Friendly", "Clean Work"],
      comment:
        "Fast, safe outlet replacement with clear upfront pricing.",
    },
  ],
  ...MULTI_REGION_REVIEWS_BY_TECH_ID,
};

export function getTechnicianReviews(
  techId: string,
  tradeCategory?: TradeCategory
): TechnicianCustomerReview[] {
  const direct = PILOT_REVIEWS_BY_TECH_ID[techId];
  if (direct && direct.length > 0) return direct;

  if (tradeCategory === "plumbing") {
    return PILOT_REVIEWS_BY_TECH_ID["22222222-2222-4222-8222-222222222203"];
  }
  if (tradeCategory === "electrical") {
    return PILOT_REVIEWS_BY_TECH_ID["22222222-2222-4222-8222-222222222205"];
  }
  return PILOT_REVIEWS_BY_TECH_ID["22222222-2222-4222-8222-222222222201"];
}
