import type {
  DynamicCustomerReview,
  RatingDistributionCounts,
  TradeCategory,
} from "@/types/database";
import { PILOT_REVIEWS_BY_TECH_ID } from "@/lib/technicianTrust";

export type ReviewSortMode = "latest" | "highest" | "lowest";

export const LOCAL_REVIEWS_STORAGE_KEY = "toolmate_dynamic_reviews_v1";

/**
 * Richer baseline reviews for Depok pilot technicians so Trust Sheet displays
 * realistic 5★, 4★, and occasional 3★ reviews with Show More & sorting out of the box.
 */
const EXTRA_BASELINE_REVIEWS: Record<string, DynamicCustomerReview[]> = {
  "22222222-2222-4222-8222-222222222201": [
    {
      id: "rev-budi-3",
      technician_id: "22222222-2222-4222-8222-222222222201",
      author_name: "Bima S.",
      area: "Beji, Depok",
      rating: 4,
      tags: ["Transparent Price", "Clear Explanation"],
      comment:
        "Arrived 10 minutes past the slot start because of Margonda traffic, but explained the coil icing clearly and fixed the drain pan neatly.",
      service_category: "ac",
      created_at: "2026-11-18T09:15:00.000Z",
      dateLabel: "3 weeks ago",
    },
    {
      id: "rev-budi-4",
      technician_id: "22222222-2222-4222-8222-222222222201",
      author_name: "Tania K.",
      area: "Kukusan, Depok",
      rating: 5,
      tags: ["Clean Work", "On Time"],
      comment:
        "Very tidy chemical wash. Put plastic sheeting over the bed and checked refrigerant pressure before wrapping up.",
      service_category: "ac",
      created_at: "2026-11-08T14:20:00.000Z",
      dateLabel: "1 month ago",
    },
    {
      id: "rev-budi-5",
      technician_id: "22222222-2222-4222-8222-222222222201",
      author_name: "Arif W.",
      area: "Pondok Cina, Depok",
      rating: 3,
      tags: ["Transparent Price"],
      comment:
        "Fixed the leak well, though sourcing the replacement capacitor added an extra 30 minutes to the visit.",
      service_category: "ac",
      created_at: "2026-10-25T11:00:00.000Z",
      dateLabel: "6 weeks ago",
    },
  ],
  "22222222-2222-4222-8222-222222222202": [
    {
      id: "rev-andi-3",
      technician_id: "22222222-2222-4222-8222-222222222202",
      author_name: "Lutfi H.",
      area: "Kukusan, Depok",
      rating: 4,
      tags: ["Clean Work"],
      comment:
        "Cooling improved a lot after the indoor wash. Polite and wore shoe covers inside the room.",
      service_category: "ac",
      created_at: "2026-11-12T10:30:00.000Z",
      dateLabel: "4 weeks ago",
    },
    {
      id: "rev-andi-4",
      technician_id: "22222222-2222-4222-8222-222222222202",
      author_name: "Dewi R.",
      area: "Margonda, Depok",
      rating: 4,
      tags: ["Transparent Price"],
      comment:
        "Clear quote breakdown before starting. Outdoor fan noise dropped right away.",
      service_category: "ac",
      created_at: "2026-10-30T15:00:00.000Z",
      dateLabel: "5 weeks ago",
    },
  ],
  "22222222-2222-4222-8222-222222222203": [
    {
      id: "rev-agus-3",
      technician_id: "22222222-2222-4222-8222-222222222203",
      author_name: "Naufal A.",
      area: "Beji, Depok",
      rating: 4,
      tags: ["Clear Explanation"],
      comment:
        "Cleared our stubborn bathroom floor drain and checked the trap seal thoroughly.",
      service_category: "plumbing",
      created_at: "2026-11-15T13:10:00.000Z",
      dateLabel: "3 weeks ago",
    },
    {
      id: "rev-agus-4",
      technician_id: "22222222-2222-4222-8222-222222222203",
      author_name: "Intan M.",
      area: "Kukusan, Depok",
      rating: 5,
      tags: ["On Time", "Clean Work"],
      comment:
        "Replaced the rusty angle valve without damaging the bathroom tile. Zero drips since.",
      service_category: "plumbing",
      created_at: "2026-11-01T08:45:00.000Z",
      dateLabel: "5 weeks ago",
    },
  ],
  "22222222-2222-4222-8222-222222222204": [
    {
      id: "rev-dedi-3",
      technician_id: "22222222-2222-4222-8222-222222222204",
      author_name: "Rama P.",
      area: "Kukusan, Depok",
      rating: 4,
      tags: ["Transparent Price"],
      comment:
        "Honest quote on replacing the PVC elbow under our kitchen sink. Took about 40 minutes.",
      service_category: "plumbing",
      created_at: "2026-11-11T11:30:00.000Z",
      dateLabel: "4 weeks ago",
    },
    {
      id: "rev-dedi-4",
      technician_id: "22222222-2222-4222-8222-222222222204",
      author_name: "Siska D.",
      area: "Beji, Depok",
      rating: 3,
      tags: ["On Time"],
      comment:
        "Fixed the slow drain properly, though the floor needed a quick wipe afterward.",
      service_category: "plumbing",
      created_at: "2026-10-22T16:10:00.000Z",
      dateLabel: "6 weeks ago",
    },
  ],
  "22222222-2222-4222-8222-222222222205": [
    {
      id: "rev-rizal-3",
      technician_id: "22222222-2222-4222-8222-222222222205",
      author_name: "Hadi N.",
      area: "Cinere, Depok",
      rating: 5,
      tags: ["Clear Explanation", "On Time"],
      comment:
        "Measured insulation resistance on every branch circuit and showed the readings on his meter.",
      service_category: "electrical",
      created_at: "2026-11-16T09:00:00.000Z",
      dateLabel: "3 weeks ago",
    },
    {
      id: "rev-rizal-4",
      technician_id: "22222222-2222-4222-8222-222222222205",
      author_name: "Clara V.",
      area: "Margonda, Depok",
      rating: 4,
      tags: ["Clean Work"],
      comment:
        "Neat breaker box labeling and safe replacement of a warm kitchen socket.",
      service_category: "electrical",
      created_at: "2026-11-04T14:00:00.000Z",
      dateLabel: "1 month ago",
    },
  ],
  "22222222-2222-4222-8222-222222222206": [
    {
      id: "rev-yusuf-3",
      technician_id: "22222222-2222-4222-8222-222222222206",
      author_name: "Gilang T.",
      area: "Pondok Cina, Depok",
      rating: 4,
      tags: ["Transparent Price"],
      comment:
        "Replaced a faulty 10A MCB quickly and tested under full AC + kettle load.",
      service_category: "electrical",
      created_at: "2026-11-10T10:15:00.000Z",
      dateLabel: "4 weeks ago",
    },
    {
      id: "rev-yusuf-4",
      technician_id: "22222222-2222-4222-8222-222222222206",
      author_name: "Nia F.",
      area: "Kukusan, Depok",
      rating: 4,
      tags: ["On Time"],
      comment:
        "Checked our flickering ceiling switch and tightened the loose neutral terminal.",
      service_category: "electrical",
      created_at: "2026-10-28T13:45:00.000Z",
      dateLabel: "6 weeks ago",
    },
  ],
};

function inferBaselineTimestamp(dateLabel: string, index: number): string {
  const baseMs = Date.parse("2026-12-09T12:00:00.000Z");
  const lower = dateLabel.toLowerCase();
  const numMatch = lower.match(/(\d+)/);
  const qty = numMatch ? Number(numMatch[1]) : index + 1;
  let offsetDays = (index + 1) * 7;
  if (lower.includes("day")) offsetDays = qty;
  else if (lower.includes("week")) offsetDays = qty * 7;
  else if (lower.includes("month")) offsetDays = qty * 30;
  return new Date(baseMs - offsetDays * 86_400_000).toISOString();
}

/** True when the technician has their own curated pilot reviews (not a category fallback). */
export function hasOwnBaselineReviews(techId: string): boolean {
  return Boolean(PILOT_REVIEWS_BY_TECH_ID[techId]);
}

export function getBaselineReviewsForTechnician(
  techId: string,
  tradeCategory?: TradeCategory
): DynamicCustomerReview[] {
  const rawBase =
    PILOT_REVIEWS_BY_TECH_ID[techId] ??
    (tradeCategory === "plumbing"
      ? PILOT_REVIEWS_BY_TECH_ID["22222222-2222-4222-8222-222222222203"]
      : tradeCategory === "electrical"
        ? PILOT_REVIEWS_BY_TECH_ID["22222222-2222-4222-8222-222222222205"]
        : PILOT_REVIEWS_BY_TECH_ID["22222222-2222-4222-8222-222222222201"]) ??
    [];

  const normalizedBase: DynamicCustomerReview[] = rawBase.map((rev, idx) => ({
    id: rev.id,
    technician_id: techId,
    author_name: rev.reviewerName,
    area: rev.area,
    rating: rev.rating,
    comment: rev.comment,
    tags: rev.tags,
    service_category: tradeCategory,
    created_at: inferBaselineTimestamp(rev.dateLabel, idx),
    dateLabel: rev.dateLabel,
  }));

  const extras = EXTRA_BASELINE_REVIEWS[techId] ?? [
    {
      id: `rev-extra-${techId.slice(-4)}-1`,
      technician_id: techId,
      author_name: "Reza M.",
      area: rawBase[0]?.area || "Nearby area",
      rating: 4,
      tags: ["Transparent Price", "On Time"],
      comment:
        "Explained the repair options clearly before starting and stuck to the itemized quote.",
      service_category: tradeCategory,
      created_at: "2026-11-14T10:00:00.000Z",
      dateLabel: "3 weeks ago",
    },
    {
      id: `rev-extra-${techId.slice(-4)}-2`,
      technician_id: techId,
      author_name: "Dina L.",
      area: rawBase[1]?.area || rawBase[0]?.area || "Nearby area",
      rating: 5,
      tags: ["Clean Work"],
      comment:
        "Tested everything thoroughly before wrapping up and left the workspace spotless.",
      service_category: tradeCategory,
      created_at: "2026-11-02T15:30:00.000Z",
      dateLabel: "1 month ago",
    },
  ];

  const seen = new Set<string>();
  const combined: DynamicCustomerReview[] = [];
  for (const rev of [...normalizedBase, ...extras]) {
    if (seen.has(rev.id)) continue;
    seen.add(rev.id);
    combined.push(rev);
  }
  return combined;
}

/**
 * Generates a realistic historical star distribution matching a technician's
 * baseline rating and completed review count so total count (e.g. 42 -> 43)
 * and 5★..1★ bars update truthfully when real reviews are added.
 */
export function buildBaselineDistribution(
  baselineRating: number,
  baselineCount: number
): RatingDistributionCounts {
  const total = Math.max(0, Math.round(baselineCount));
  if (total === 0) {
    return { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  }
  const target = Math.max(1, Math.min(5, Number.isFinite(baselineRating) ? baselineRating : 4.8));
  const counts: RatingDistributionCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  if (target >= 4.9) {
    counts[4] = Math.max(1, Math.round(total * 0.08));
    counts[3] = total >= 25 ? 1 : 0;
  } else if (target >= 4.8) {
    counts[4] = Math.max(1, Math.round(total * 0.14));
    counts[3] = Math.max(1, Math.round(total * 0.03));
  } else if (target >= 4.6) {
    counts[4] = Math.max(1, Math.round(total * 0.2));
    counts[3] = Math.max(1, Math.round(total * 0.06));
  } else {
    counts[4] = Math.max(1, Math.round(total * 0.25));
    counts[3] = Math.max(1, Math.round(total * 0.1));
    counts[2] = Math.max(0, Math.round(total * 0.04));
  }

  const nonFive = counts[4] + counts[3] + counts[2] + counts[1];
  if (nonFive >= total) {
    counts[5] = Math.max(1, total - 1);
    counts[4] = Math.max(0, total - counts[5]);
    counts[3] = 0;
    counts[2] = 0;
    counts[1] = 0;
  } else {
    counts[5] = total - nonFive;
  }
  return counts;
}

export interface TechnicianReviewSummary {
  averageRating: number;
  totalReviews: number;
  distribution: RatingDistributionCounts;
  percentages: RatingDistributionCounts;
  reviews: DynamicCustomerReview[];
}

export function mergeTechnicianReviews(
  techId: string,
  submittedReviews: DynamicCustomerReview[] = [],
  tradeCategory?: TradeCategory
): DynamicCustomerReview[] {
  const baseline = getBaselineReviewsForTechnician(techId, tradeCategory);
  const forTech = submittedReviews.filter((r) => r.technician_id === techId);

  const seenIds = new Set<string>();
  const seenBookings = new Set<string>();
  const merged: DynamicCustomerReview[] = [];

  // Put newly submitted reviews first so dedup prefers live data
  for (const rev of [...forTech, ...baseline]) {
    if (rev.booking_id && seenBookings.has(rev.booking_id)) continue;
    if (seenIds.has(rev.id)) continue;
    seenIds.add(rev.id);
    if (rev.booking_id) seenBookings.add(rev.booking_id);
    merged.push(rev);
  }
  return merged;
}

export function sortTechnicianReviews(
  reviews: DynamicCustomerReview[],
  sortBy: ReviewSortMode
): DynamicCustomerReview[] {
  const copy = [...reviews];
  const timeOf = (r: DynamicCustomerReview) => {
    const ms = Date.parse(r.created_at);
    return Number.isFinite(ms) ? ms : 0;
  };
  if (sortBy === "highest") {
    return copy.sort((a, b) => b.rating - a.rating || timeOf(b) - timeOf(a));
  }
  if (sortBy === "lowest") {
    return copy.sort((a, b) => a.rating - b.rating || timeOf(b) - timeOf(a));
  }
  return copy.sort((a, b) => timeOf(b) - timeOf(a));
}

export function computeTechnicianReviewSummary(params: {
  techId: string;
  baselineRating: number;
  baselineCount: number;
  submittedReviews?: DynamicCustomerReview[];
  tradeCategory?: TradeCategory;
}): TechnicianReviewSummary {
  const { techId, baselineRating, baselineCount, submittedReviews = [], tradeCategory } = params;
  const liveForTech = submittedReviews.filter((r) => r.technician_id === techId);

  // Deduplicate live reviews by booking_id / id
  const uniqueLive: DynamicCustomerReview[] = [];
  const seenIds = new Set<string>();
  const seenBookings = new Set<string>();
  for (const rev of liveForTech) {
    if (rev.booking_id && seenBookings.has(rev.booking_id)) continue;
    if (seenIds.has(rev.id)) continue;
    seenIds.add(rev.id);
    if (rev.booking_id) seenBookings.add(rev.booking_id);
    uniqueLive.push(rev);
  }

  const baseDist = buildBaselineDistribution(baselineRating, baselineCount);
  const distribution: RatingDistributionCounts = { ...baseDist };

  for (const rev of uniqueLive) {
    const star = Math.max(1, Math.min(5, Math.round(rev.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[star] += 1;
  }

  const totalReviews =
    distribution[5] +
    distribution[4] +
    distribution[3] +
    distribution[2] +
    distribution[1];

  const weightedSum =
    distribution[5] * 5 +
    distribution[4] * 4 +
    distribution[3] * 3 +
    distribution[2] * 2 +
    distribution[1] * 1;

  const averageRating =
    totalReviews > 0
      ? Math.round((weightedSum / totalReviews) * 10) / 10
      : Math.round(baselineRating * 10) / 10;

  const percentages: RatingDistributionCounts = {
    5: totalReviews > 0 ? Math.round((distribution[5] / totalReviews) * 100) : 0,
    4: totalReviews > 0 ? Math.round((distribution[4] / totalReviews) * 100) : 0,
    3: totalReviews > 0 ? Math.round((distribution[3] / totalReviews) * 100) : 0,
    2: totalReviews > 0 ? Math.round((distribution[2] / totalReviews) * 100) : 0,
    1: totalReviews > 0 ? Math.round((distribution[1] / totalReviews) * 100) : 0,
  };

  const reviews = sortTechnicianReviews(
    mergeTechnicianReviews(techId, uniqueLive, tradeCategory),
    "latest"
  );

  return {
    averageRating,
    totalReviews,
    distribution,
    percentages,
    reviews,
  };
}

export function formatRelativeReviewDate(
  iso: string,
  fallbackLabel?: string
): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return fallbackLabel || "Recently";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 120) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (fallbackLabel) return fallbackLabel;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
  return `${Math.max(1, Math.floor(days / 30))} month${days >= 60 ? "s" : ""} ago`;
}

export function loadLocalDynamicReviews(
  storage?: Pick<Storage, "getItem"> | null
): DynamicCustomerReview[] {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return [];
  try {
    const raw = target.getItem(LOCAL_REVIEWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DynamicCustomerReview =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            typeof item.technician_id === "string" &&
            typeof item.rating === "number"
        )
    );
  } catch {
    return [];
  }
}

export function saveLocalDynamicReview(
  review: DynamicCustomerReview,
  storage?: Pick<Storage, "getItem" | "setItem"> | null
): DynamicCustomerReview[] {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  const existing = loadLocalDynamicReviews(target);
  const filtered = existing.filter(
    (item) =>
      item.id !== review.id &&
      !(review.booking_id && item.booking_id === review.booking_id)
  );
  const next = [review, ...filtered];
  if (target) {
    try {
      target.setItem(LOCAL_REVIEWS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}
