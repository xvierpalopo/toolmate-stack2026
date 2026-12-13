import {
  MULTI_REGION_PROFILES,
  MULTI_REGION_TECHNICIANS,
} from "@/lib/multiRegionPros";

export const PILOT_HOMEOWNER_IDS = [
  "11111111-1111-4111-8111-111111111101", // Rani
] as const;

export const PILOT_DEPOK_PROFILE_IDS = [
  "11111111-1111-4111-8111-111111111101", // Rani (homeowner)
  "11111111-1111-4111-8111-111111111102", // Pak Budi
  "11111111-1111-4111-8111-111111111103", // Mas Andi
  "11111111-1111-4111-8111-111111111104", // Agus Santoso
  "11111111-1111-4111-8111-111111111105", // Dedi Kurniawan
  "11111111-1111-4111-8111-111111111106", // Rizal Hidayat
  "11111111-1111-4111-8111-111111111107", // Yusuf Rahman
  "11111111-1111-4111-8111-111111111108", // Bang Reza (fallback)
] as const;

export const PILOT_DEPOK_TECHNICIAN_IDS = [
  "22222222-2222-4222-8222-222222222201", // Pak Budi
  "22222222-2222-4222-8222-222222222202", // Mas Andi
  "22222222-2222-4222-8222-222222222203", // Agus Santoso
  "22222222-2222-4222-8222-222222222204", // Dedi Kurniawan
  "22222222-2222-4222-8222-222222222205", // Rizal Hidayat
  "22222222-2222-4222-8222-222222222206", // Yusuf Rahman
  "22222222-2222-4222-8222-222222222225", // Bang Reza (fallback)
] as const;

export const PILOT_PROFILE_ID_SET = new Set<string>([
  ...PILOT_DEPOK_PROFILE_IDS,
  ...MULTI_REGION_PROFILES.map((p) => p.id),
]);

export const PILOT_TECHNICIAN_ID_SET = new Set<string>([
  ...PILOT_DEPOK_TECHNICIAN_IDS,
  ...MULTI_REGION_TECHNICIANS.map((t) => t.id),
]);

export function isPilotProfileId(id: string | null | undefined): boolean {
  return typeof id === "string" && PILOT_PROFILE_ID_SET.has(id.trim());
}

export function isPilotTechnicianId(id: string | null | undefined): boolean {
  return typeof id === "string" && PILOT_TECHNICIAN_ID_SET.has(id.trim());
}

export function isPilotAccountId(id: string | null | undefined): boolean {
  return isPilotProfileId(id) || isPilotTechnicianId(id);
}

export function isPilotTechnicianRow(
  tech: { id?: string | null; user_id?: string | null } | null | undefined
): boolean {
  if (!tech) return false;
  return isPilotTechnicianId(tech.id) || isPilotProfileId(tech.user_id);
}
