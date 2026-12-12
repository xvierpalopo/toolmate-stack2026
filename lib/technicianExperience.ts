export const PILOT_EXPERIENCE_BUCKETS = [
  "2–3 years",
  "3–5 years",
  "5–7 years",
  "7–9 years",
  "10+ years",
] as const;

export type PilotExperienceBucket = (typeof PILOT_EXPERIENCE_BUCKETS)[number];

/**
 * Deterministic experience distribution for pilot technicians across all hubs,
 * aligned with completed job counts and seniority. Zero SQL migrations required.
 */
export const DEFAULT_EXPERIENCE_BY_TECH_ID: Record<
  string,
  PilotExperienceBucket
> = {
  // Depok Pilot
  "22222222-2222-4222-8222-222222222201": "7–9 years", // Pak Budi (42 jobs)
  "22222222-2222-4222-8222-222222222202": "5–7 years", // Mas Andi (35 jobs)
  "22222222-2222-4222-8222-222222222203": "5–7 years", // Agus Santoso (31 jobs)
  "22222222-2222-4222-8222-222222222204": "2–3 years", // Dedi Kurniawan (24 jobs)
  "22222222-2222-4222-8222-222222222205": "10+ years", // Rizal Hidayat (51 jobs)
  "22222222-2222-4222-8222-222222222206": "3–5 years", // Yusuf Rahman (27 jobs)
  "22222222-2222-4222-8222-222222222225": "3–5 years", // Bang Reza (29 jobs)
  "demo-applicant-arman": "5–7 years", // Arman Pratama (Pending demo applicant)

  // Bandung
  "22222222-2222-4222-8222-222222222207": "10+ years", // Kang Dadan (48 jobs)
  "22222222-2222-4222-8222-222222222208": "5–7 years", // Kang Asep (39 jobs)
  "22222222-2222-4222-8222-222222222209": "7–9 years", // Pak Hendra (34 jobs)
  "22222222-2222-4222-8222-222222222210": "3–5 years", // Kang Rian (28 jobs)
  "22222222-2222-4222-8222-222222222211": "10+ years", // Pak Taufik (53 jobs)
  "22222222-2222-4222-8222-222222222212": "2–3 years", // Kang Ilham (31 jobs)

  // Jakarta Selatan
  "22222222-2222-4222-8222-222222222213": "7–9 years", // Bang Irfan (44 jobs)
  "22222222-2222-4222-8222-222222222214": "10+ years", // Pak Wahyu (47 jobs)

  // Tangerang
  "22222222-2222-4222-8222-222222222215": "5–7 years", // Mas Fajar (36 jobs)
  "22222222-2222-4222-8222-222222222216": "3–5 years", // Pak Slamet (30 jobs)

  // Bekasi
  "22222222-2222-4222-8222-222222222217": "7–9 years", // Bang Roni (38 jobs)
  "22222222-2222-4222-8222-222222222218": "2–3 years", // Mas Eko (29 jobs)

  // Bogor
  "22222222-2222-4222-8222-222222222219": "7–9 years", // Kang Ujang (41 jobs)
  "22222222-2222-4222-8222-222222222220": "5–7 years", // Pak Maman (33 jobs)
  "22222222-2222-4222-8222-222222222221": "10+ years", // Kang Cecep (37 jobs)

  // Cianjur
  "22222222-2222-4222-8222-222222222222": "5–7 years", // Kang Ridwan (32 jobs)
  "22222222-2222-4222-8222-222222222223": "3–5 years", // Pak Yayan (27 jobs)
  "22222222-2222-4222-8222-222222222224": "7–9 years", // Kang Deni (35 jobs)
};

function isLegacyUniformDefault(val: string): boolean {
  return /^3\s*[–-]\s*5\s*years$/i.test(val.trim());
}

function hashTechId(techId: string): number {
  let hash = 0;
  for (let i = 0; i < techId.length; i += 1) {
    hash = (hash * 31 + techId.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function resolveTechnicianExperienceYears(
  techId: string,
  verificationProfile?: unknown,
  explicitExperience?: string | null,
  isDemoSample = false
): string {
  const fromProfile =
    verificationProfile &&
    typeof verificationProfile === "object" &&
    !Array.isArray(verificationProfile) &&
    typeof (verificationProfile as Record<string, unknown>).experience_years ===
      "string"
      ? String(
          (verificationProfile as Record<string, unknown>).experience_years
        ).trim()
      : "";

  const stored = (explicitExperience || "").trim() || fromProfile;

  if (stored) {
    if (!isDemoSample && !(techId in DEFAULT_EXPERIENCE_BY_TECH_ID)) {
      return stored;
    }
    if (!isLegacyUniformDefault(stored)) {
      return stored;
    }
  }

  if (techId in DEFAULT_EXPERIENCE_BY_TECH_ID) {
    return DEFAULT_EXPERIENCE_BY_TECH_ID[techId];
  }

  return PILOT_EXPERIENCE_BUCKETS[
    hashTechId(techId || "tech") % PILOT_EXPERIENCE_BUCKETS.length
  ];
}

export function getAgeRangeForExperience(experienceYears: string): {
  minAge: number;
  maxAge: number;
} {
  const normalized = (experienceYears || "").trim().toLowerCase();
  if (normalized.includes("10+")) {
    return { minAge: 41, maxAge: 48 };
  }
  if (/7\s*[–-]\s*9/.test(normalized)) {
    return { minAge: 36, maxAge: 40 };
  }
  if (/5\s*[–-]\s*7/.test(normalized) || normalized.includes("5+")) {
    return { minAge: 31, maxAge: 35 };
  }
  if (/3\s*[–-]\s*5/.test(normalized)) {
    return { minAge: 27, maxAge: 30 };
  }
  if (
    /2\s*[–-]\s*3/.test(normalized) ||
    /1\s*[–-]\s*3/.test(normalized) ||
    normalized.includes("< 1")
  ) {
    return { minAge: 24, maxAge: 26 };
  }
  return { minAge: 28, maxAge: 35 };
}
