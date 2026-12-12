function normalizeIndonesianDigits(raw?: string | null): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

/**
 * Formats Indonesian mobile numbers consistently as +62 812-XXXX-XXXX.
 */
export function formatIndonesianPhone(raw?: string | null): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";

  const digits = normalizeIndonesianDigits(trimmed);
  if (digits.startsWith("62")) {
    const local = digits.slice(2);
    if (local.length >= 10 && local.length <= 13) {
      return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`;
    }
    if (local.length === 9) {
      return `+62 ${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
    }
    return `+62 ${local}`;
  }

  return trimmed;
}

/**
 * Deterministic synthetic recommender phone for pilot/demo profiles.
 * Always uses the +62 812-5550-02XX dummy pattern (never 0000-0000).
 */
export function buildDemoRecommenderPhone(techId: string): string {
  let hash = 0;
  for (let i = 0; i < techId.length; i += 1) {
    hash = (hash * 31 + techId.charCodeAt(i)) >>> 0;
  }
  const suffix = String((hash % 89) + 10);
  return `+62 812-5550-02${suffix}`;
}

export function isDemoOrSyntheticPhone(
  rawPhone?: string | null,
  opts?: { isDemoSample?: boolean; email?: string | null }
): boolean {
  if (opts?.isDemoSample) return true;
  if ((opts?.email || "").trim().toLowerCase().endsWith("@toolmate.demo")) {
    return true;
  }

  const digits = normalizeIndonesianDigits(rawPhone);
  if (!digits) return false;

  return (
    digits.startsWith("62812100000") ||
    digits.startsWith("62812200000") ||
    digits.startsWith("6281255500") ||
    digits.startsWith("6281200000") ||
    digits.endsWith("00000000")
  );
}

/**
 * Returns a WhatsApp link only for real non-demo accounts.
 * Returns null for pilot/demo or synthetic numbers so staff never message strangers.
 */
export function buildSafeWhatsAppUrl(
  rawPhone?: string | null,
  opts?: { isDemoSample?: boolean; email?: string | null }
): string | null {
  if (!rawPhone || isDemoOrSyntheticPhone(rawPhone, opts)) {
    return null;
  }
  const digits = normalizeIndonesianDigits(rawPhone);
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}`;
}
