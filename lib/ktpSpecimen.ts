import { getAgeRangeForExperience } from "@/lib/technicianExperience";

/**
 * Distinguishes real uploaded KTP images (e.g. Supabase Storage public URLs)
 * from empty values, unrenderable local storage references, or static demo specimens.
 */
export function isRealUploadedKtpUrl(url?: string | null): boolean {
  const trimmed = (url || "").trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("/assets/") ||
    lower.startsWith("/demo/") ||
    lower.includes("/assets/demo-ktp/") ||
    lower.includes("ktp-specimen") ||
    lower.startsWith("storage://")
  ) {
    return false;
  }

  if (lower.startsWith("data:image/")) {
    return true;
  }

  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    try {
      const parsed = new URL(trimmed);
      const pathname = parsed.pathname.toLowerCase();
      if (
        pathname.startsWith("/assets/") ||
        pathname.startsWith("/demo/") ||
        pathname.includes("ktp-specimen")
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export interface KtpSpecimenData {
  provinceHeader: string;
  cityHeader: string;
  birthPlace: string;
  nik: string;
  fullName: string;
  birthDateFormatted: string;
  gender: string;
  addressLine: string;
  district: string;
  occupation: string;
  citizenship: string;
  validUntil: string;
  issueCity: string;
  issueDateFormatted: string;
  signatureVariant: 0 | 1 | 2 | 3;
}

interface RegionSpec {
  provinceHeader: string;
  cityHeader: string;
  birthPlace: string;
  issueCity: string;
  nikPrefix: string;
}

const REGION_DEFAULT: RegionSpec = {
  provinceHeader: "PROVINSI JAWA BARAT",
  cityHeader: "KOTA DEPOK",
  birthPlace: "DEPOK",
  issueCity: "DEPOK",
  nikPrefix: "3276",
};

function resolveRegionSpec(area: string): RegionSpec {
  const lower = (area || "").toLowerCase();

  if (
    lower.includes("jakarta selatan") ||
    lower.includes("kemang") ||
    lower.includes("tebet")
  ) {
    return {
      provinceHeader: "PROVINSI DKI JAKARTA",
      cityHeader: "KOTA JAKARTA SELATAN",
      birthPlace: "JAKARTA",
      issueCity: "JAKARTA SELATAN",
      nikPrefix: "3174",
    };
  }

  if (
    lower.includes("tangerang selatan") ||
    lower.includes("bsd") ||
    lower.includes("serpong") ||
    lower.includes("bintaro")
  ) {
    return {
      provinceHeader: "PROVINSI BANTEN",
      cityHeader: "KOTA TANGERANG SELATAN",
      birthPlace: "TANGERANG",
      issueCity: "TANGERANG SELATAN",
      nikPrefix: "3674",
    };
  }

  if (lower.includes("tangerang")) {
    return {
      provinceHeader: "PROVINSI BANTEN",
      cityHeader: "KOTA TANGERANG",
      birthPlace: "TANGERANG",
      issueCity: "TANGERANG",
      nikPrefix: "3671",
    };
  }

  if (lower.includes("bandung")) {
    return {
      provinceHeader: "PROVINSI JAWA BARAT",
      cityHeader: "KOTA BANDUNG",
      birthPlace: "BANDUNG",
      issueCity: "BANDUNG",
      nikPrefix: "3273",
    };
  }

  if (lower.includes("bekasi")) {
    return {
      provinceHeader: "PROVINSI JAWA BARAT",
      cityHeader: "KOTA BEKASI",
      birthPlace: "BEKASI",
      issueCity: "BEKASI",
      nikPrefix: "3275",
    };
  }

  if (lower.includes("bogor")) {
    return {
      provinceHeader: "PROVINSI JAWA BARAT",
      cityHeader: "KOTA BOGOR",
      birthPlace: "BOGOR",
      issueCity: "BOGOR",
      nikPrefix: "3271",
    };
  }

  if (lower.includes("cianjur")) {
    return {
      provinceHeader: "PROVINSI JAWA BARAT",
      cityHeader: "KABUPATEN CIANJUR",
      birthPlace: "CIANJUR",
      issueCity: "CIANJUR",
      nikPrefix: "3203",
    };
  }

  return REGION_DEFAULT;
}

function resolveOccupation(tradeCategory?: string | null): string {
  const trade = (tradeCategory || "").toLowerCase();
  if (trade === "ac") return "TEKNISI AC";
  if (trade === "plumbing") return "TEKNISI PLAMBING";
  if (trade === "electrical") return "TEKNISI LISTRIK";
  return "TEKNISI";
}

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function buildKtpSpecimenData(input: {
  id: string;
  fullName: string;
  area: string;
  experienceYears: string;
  tradeCategory?: string | null;
}): KtpSpecimenData {
  const region = resolveRegionSpec(input.area);
  const hash = hashSeed(`${input.id}|${input.fullName}`);

  const { minAge, maxAge } = getAgeRangeForExperience(input.experienceYears);
  const ageSpan = Math.max(1, maxAge - minAge + 1);
  const age = minAge + (hash % ageSpan);
  const birthYear = 2026 - age;
  const month = ((hash >>> 4) % 12) + 1;
  const day = ((hash >>> 8) % 28) + 1;

  const dd = String(day).padStart(2, "0");
  const mm = String(month).padStart(2, "0");
  const yy = String(birthYear % 100).padStart(2, "0");

  // 4-digit city prefix + 6-digit DDMMYY + 6-digit zero-padded synthetic suffix = 16 digits
  const syntheticSuffix = String((hash % 89) + 1).padStart(6, "0");
  const nik = `${region.nikPrefix}${dd}${mm}${yy}${syntheticSuffix}`;

  const cleanArea = (input.area || "Depok").trim();
  const areaParts = cleanArea
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const district = (areaParts[0] || region.birthPlace).toUpperCase();
  const addressLine = `${cleanArea.toUpperCase()} (DEMO SPECIMEN)`;

  const issueYear = 2020 + ((hash >>> 12) % 4);

  return {
    provinceHeader: region.provinceHeader,
    cityHeader: region.cityHeader,
    birthPlace: region.birthPlace,
    nik,
    fullName: (input.fullName || "TECHNICIAN").trim().toUpperCase(),
    birthDateFormatted: `${dd}-${mm}-${birthYear}`,
    gender: "LAKI-LAKI",
    addressLine,
    district,
    occupation: resolveOccupation(input.tradeCategory),
    citizenship: "WNI",
    validUntil: "SEUMUR HIDUP",
    issueCity: region.issueCity,
    issueDateFormatted: `${dd}-${mm}-${issueYear}`,
    signatureVariant: (hash % 4) as 0 | 1 | 2 | 3,
  };
}
