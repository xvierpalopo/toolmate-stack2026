export const AVATAR_MAX_FILE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const DEMO_HOMEOWNER_AVATAR = "/assets/avatars/user-rani.webp";
export const DEMO_TECHNICIAN_AVATAR = "/assets/avatars/tech-pak-budi.webp";

/**
 * Deterministic avatar map for all Depok pilot & multi-region verified pros.
 * Guarantees zero duplicate faces within the same city hub.
 */
export const TECH_AVATAR_BY_ID: Record<string, string> = {
  // Depok Pilot (6 unique + Bang Reza fallback)
  "22222222-2222-4222-8222-222222222201": "/assets/avatars/tech-pak-budi.webp",
  "22222222-2222-4222-8222-222222222202": "/assets/avatars/tech-mas-andi.webp",
  "22222222-2222-4222-8222-222222222203": "/assets/avatars/tech-agus-santoso.webp",
  "22222222-2222-4222-8222-222222222204": "/assets/avatars/tech-dedi-kurniawan.webp",
  "22222222-2222-4222-8222-222222222205": "/assets/avatars/tech-rizal-hidayat.webp",
  "22222222-2222-4222-8222-222222222206": "/assets/avatars/tech-yusuf-rahman.webp",
  "22222222-2222-4222-8222-222222222225": "/assets/avatars/tech-pool-1.webp",

  // Bandung (6 unique pool avatars)
  "22222222-2222-4222-8222-222222222207": "/assets/avatars/tech-pool-1.webp",
  "22222222-2222-4222-8222-222222222208": "/assets/avatars/tech-pool-2.webp",
  "22222222-2222-4222-8222-222222222209": "/assets/avatars/tech-pool-3.webp",
  "22222222-2222-4222-8222-222222222210": "/assets/avatars/tech-pool-4.webp",
  "22222222-2222-4222-8222-222222222211": "/assets/avatars/tech-pool-5.webp",
  "22222222-2222-4222-8222-222222222212": "/assets/avatars/tech-pool-6.webp",

  // Jakarta Selatan (2 unique)
  "22222222-2222-4222-8222-222222222213": "/assets/avatars/tech-pool-2.webp",
  "22222222-2222-4222-8222-222222222214": "/assets/avatars/tech-pool-5.webp",

  // Tangerang (2 unique)
  "22222222-2222-4222-8222-222222222215": "/assets/avatars/tech-pool-3.webp",
  "22222222-2222-4222-8222-222222222216": "/assets/avatars/tech-pool-1.webp",

  // Bekasi (2 unique)
  "22222222-2222-4222-8222-222222222217": "/assets/avatars/tech-pool-4.webp",
  "22222222-2222-4222-8222-222222222218": "/assets/avatars/tech-pool-6.webp",

  // Bogor (3 unique)
  "22222222-2222-4222-8222-222222222219": "/assets/avatars/tech-pool-1.webp",
  "22222222-2222-4222-8222-222222222220": "/assets/avatars/tech-pool-3.webp",
  "22222222-2222-4222-8222-222222222221": "/assets/avatars/tech-pool-5.webp",

  // Cianjur (3 unique)
  "22222222-2222-4222-8222-222222222222": "/assets/avatars/tech-pool-2.webp",
  "22222222-2222-4222-8222-222222222223": "/assets/avatars/tech-pool-4.webp",
  "22222222-2222-4222-8222-222222222224": "/assets/avatars/tech-pool-6.webp",
};

export function resolveTechnicianAvatarUrl(
  techId?: string | null,
  explicitUrl?: string | null
): string | undefined {
  const cleaned = typeof explicitUrl === "string" ? explicitUrl.trim() : "";
  if (cleaned) return cleaned;
  if (!techId) return undefined;
  return TECH_AVATAR_BY_ID[techId];
}

export function validateAvatarUploadFile(file: {
  type?: string | null;
  size: number;
}): { ok: boolean; error?: string } {
  const mime = (file.type || "").toLowerCase();
  if (!(ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(mime)) {
    return {
      ok: false,
      error: "Upload a JPG, PNG, or WebP profile photo.",
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      ok: false,
      error: "Selected profile photo is empty.",
    };
  }
  if (file.size > AVATAR_MAX_FILE_BYTES) {
    return {
      ok: false,
      error: "Profile photo must be 5 MB or smaller.",
    };
  }
  return { ok: true };
}
