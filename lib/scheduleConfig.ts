import type { SupabaseClient } from "@supabase/supabase-js";
import { TRAVEL_BUFFER_MINUTES } from "@/lib/supabase";
import type { AvailabilitySlot } from "@/types/database";

export const WIB_TIMEZONE = "Asia/Jakarta" as const;
export const SLOT_LEAD_MINUTES_WIB = 30;

export const STANDARD_WIB_BLOCKS = [
  "08:00-10:00",
  "10:00-12:00",
  "13:00-15:00",
  "15:00-17:00",
  "18:00-20:00",
] as const;

export type WeekdayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export const WEEKDAY_KEYS: readonly WeekdayKey[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

export const WEEKDAY_LABELS: Record<WeekdayKey, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

export type WorkingHoursMode =
  | "same_every_day"
  | "weekdays_weekend"
  | "custom";

export interface DayWorkingHours {
  enabled: boolean;
  blocks: string[];
}

export interface WorkingHoursConfig {
  mode: WorkingHoursMode;
  timezone: "Asia/Jakarta";
  days: Record<WeekdayKey, DayWorkingHours>;
}

export interface ScheduleDayOverride {
  day_off?: boolean;
  blocks?: string[];
  updated_at?: string;
}

export interface WibDateOption {
  dateKey: string;
  label: string;
  shortLabel: string;
  weekday: WeekdayKey;
  isToday: boolean;
  isTomorrow: boolean;
}

export interface ScheduleSlotView {
  id: string;
  technician_id: string;
  date_key: string;
  block_key: string;
  label: string;
  slot_start: string;
  slot_end: string;
  is_locked: boolean;
  has_active_booking: boolean;
  is_passed: boolean;
  is_available: boolean;
  travel_buffer_minutes: number;
}

export interface ParsedBlockRange {
  startHour: number;
  startMin: number;
  endHour: number;
  endMin: number;
  startMinutes: number;
  endMinutes: number;
  normalized: string;
}

const wibDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: WIB_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const wibTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: WIB_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const wibWeekdayFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: WIB_TIMEZONE,
  weekday: "short",
});

const wibDayNumFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: WIB_TIMEZONE,
  day: "numeric",
});

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Parses standard ("08:00-10:00", "08:00 – 10:00") and legacy seed/auto-seed
 * ("09:00-11:00", "11:00-13:00", "13:30-15:30") time blocks gracefully.
 */
export function parseBlockRange(raw: string): ParsedBlockRange | null {
  if (typeof raw !== "string") return null;
  const match = raw.match(
    /^\s*(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})\s*$/
  );
  if (!match) return null;

  const startHour = Number(match[1]);
  const startMin = Number(match[2]);
  const endHour = Number(match[3]);
  const endMin = Number(match[4]);

  if (
    !Number.isInteger(startHour) ||
    !Number.isInteger(startMin) ||
    !Number.isInteger(endHour) ||
    !Number.isInteger(endMin) ||
    startHour < 0 ||
    startHour > 23 ||
    startMin < 0 ||
    startMin > 59 ||
    endHour < 0 ||
    endHour > 24 ||
    endMin < 0 ||
    endMin > 59 ||
    (endHour === 24 && endMin !== 0)
  ) {
    return null;
  }

  const startMinutes = startHour * 60 + startMin;
  const endMinutes = endHour * 60 + endMin;
  if (endMinutes <= startMinutes) return null;

  return {
    startHour,
    startMin,
    endHour,
    endMin,
    startMinutes,
    endMinutes,
    normalized: `${pad2(startHour)}:${pad2(startMin)}-${pad2(endHour)}:${pad2(endMin)}`,
  };
}

export function formatBlockLabel(block: string): string {
  const parsed = parseBlockRange(block);
  if (!parsed) return block;
  return `${pad2(parsed.startHour)}:${pad2(parsed.startMin)} – ${pad2(parsed.endHour)}:${pad2(parsed.endMin)}`;
}

export function sortBlocksChronologically(blocks: readonly string[]): string[] {
  const seen = new Map<string, ParsedBlockRange>();
  for (const raw of blocks) {
    const parsed = parseBlockRange(raw);
    if (parsed && !seen.has(parsed.normalized)) {
      seen.set(parsed.normalized, parsed);
    }
  }
  return Array.from(seen.values())
    .sort(
      (a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes
    )
    .map((p) => p.normalized);
}

export function getWibDateKey(input: Date | string): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return wibDateFormatter.format(new Date());
  }
  return wibDateFormatter.format(date);
}

export function getWibWeekdayKey(dateKey: string): WeekdayKey {
  const anchor = new Date(`${dateKey}T12:00:00+07:00`);
  if (Number.isNaN(anchor.getTime())) return "mon";
  const short = wibWeekdayFormatter.format(anchor).slice(0, 3).toLowerCase();
  if ((WEEKDAY_KEYS as readonly string[]).includes(short)) {
    return short as WeekdayKey;
  }
  return "mon";
}

export function getNextWibDates(
  days = 7,
  now: Date = new Date()
): WibDateOption[] {
  const safeDays = Math.min(Math.max(Math.trunc(days), 1), 14);
  const todayKey = getWibDateKey(now);
  const [yStr, mStr, dStr] = todayKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);

  const out: WibDateOption[] = [];
  for (let i = 0; i < safeDays; i += 1) {
    // 05:00 UTC === 12:00 WIB, avoiding any midnight/date boundary drift
    const anchor = new Date(Date.UTC(y, m - 1, d + i, 5, 0, 0));
    const dateKey = getWibDateKey(anchor);
    const weekday = getWibWeekdayKey(dateKey);
    const dayNum = wibDayNumFormatter.format(anchor);
    const shortLabel = `${WEEKDAY_LABELS[weekday]} ${dayNum}`;
    const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : shortLabel;
    out.push({
      dateKey,
      label,
      shortLabel,
      weekday,
      isToday: i === 0,
      isTomorrow: i === 1,
    });
  }
  return out;
}

export function wibBlockToIsoRange(
  dateKey: string,
  block: string
): { slot_start: string; slot_end: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const parsed = parseBlockRange(block);
  if (!parsed) return null;

  const slot_start = `${dateKey}T${pad2(parsed.startHour)}:${pad2(parsed.startMin)}:00+07:00`;
  const slot_end = `${dateKey}T${pad2(parsed.endHour)}:${pad2(parsed.endMin)}:00+07:00`;
  return { slot_start, slot_end };
}

export function getWibBlockKeyFromIso(
  slotStartIso: string,
  slotEndIso: string
): string {
  const startDate = new Date(slotStartIso);
  const endDate = new Date(slotEndIso);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return `${slotStartIso}-${slotEndIso}`;
  }
  const startStr = wibTimeFormatter.format(startDate).replace(/^24:/, "00:");
  const endStr = wibTimeFormatter.format(endDate).replace(/^24:/, "00:");
  return `${startStr}-${endStr}`;
}

export function getStartOfTodayWibIso(now: Date = new Date()): string {
  const todayKey = getWibDateKey(now);
  return `${todayKey}T00:00:00+07:00`;
}

export interface DeduplicableAvailabilitySlot {
  id: string;
  technician_id?: string;
  slot_start: string;
  slot_end: string;
  is_locked?: boolean;
  has_active_booking?: boolean;
}

export interface DeduplicateSlotsOptions {
  technicianIdFallback?: string;
  activeSlotIds?: ReadonlySet<string>;
  referencedSlotIds?: ReadonlySet<string>;
}

function normalizeSlotTimestampKey(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? String(ms) : iso;
}

function getSlotDedupePriority(
  slot: DeduplicableAvailabilitySlot,
  activeSlotIds?: ReadonlySet<string>,
  referencedSlotIds?: ReadonlySet<string>
): number {
  let score = 0;
  if (slot.has_active_booking || activeSlotIds?.has(slot.id)) {
    score += 4;
  }
  if (referencedSlotIds?.has(slot.id)) {
    score += 2;
  }
  if (slot.is_locked) {
    score += 1;
  }
  return score;
}

/**
 * Pure deterministic deduplication for availability_slots by
 * (technician_id, slot_start, slot_end). Preserves rows with an active booking
 * or booking reference or lock; breaks ties deterministically by earliest id.
 */
export function deduplicateAvailabilitySlots<T extends DeduplicableAvailabilitySlot>(
  slots: readonly T[],
  options?: DeduplicateSlotsOptions
): T[] {
  const bestByKey = new Map<string, { slot: T; priority: number }>();
  const activeSlotIds = options?.activeSlotIds;
  const referencedSlotIds = options?.referencedSlotIds;
  const fallbackTechId = options?.technicianIdFallback ?? "";

  for (const slot of slots) {
    const techId = slot.technician_id ?? fallbackTechId;
    const key = `${techId}|${normalizeSlotTimestampKey(slot.slot_start)}|${normalizeSlotTimestampKey(slot.slot_end)}`;
    const priority = getSlotDedupePriority(slot, activeSlotIds, referencedSlotIds);
    const existing = bestByKey.get(key);

    if (
      !existing ||
      priority > existing.priority ||
      (priority === existing.priority && slot.id.localeCompare(existing.slot.id) < 0)
    ) {
      bestByKey.set(key, { slot, priority });
    }
  }

  return Array.from(bestByKey.values())
    .map((entry) => entry.slot)
    .sort((a, b) => {
      const aStart = Date.parse(a.slot_start);
      const bStart = Date.parse(b.slot_start);
      if (Number.isFinite(aStart) && Number.isFinite(bStart) && aStart !== bStart) {
        return aStart - bStart;
      }
      const aEnd = Date.parse(a.slot_end);
      const bEnd = Date.parse(b.slot_end);
      if (Number.isFinite(aEnd) && Number.isFinite(bEnd) && aEnd !== bEnd) {
        return aEnd - bEnd;
      }
      return a.id.localeCompare(b.id);
    });
}

export function isSlotPassedWib(
  slotStartIso: string,
  now: Date = new Date(),
  leadMinutes = SLOT_LEAD_MINUTES_WIB
): boolean {
  const startMs = new Date(slotStartIso).getTime();
  if (!Number.isFinite(startMs)) return false;
  return startMs <= now.getTime() + leadMinutes * 60 * 1000;
}

export function isRealAuthenticatedUser(
  authUser: { email?: string | null } | null | undefined
): boolean {
  if (!authUser) return false;
  const email = (authUser.email || "").trim().toLowerCase();
  if (email.endsWith("@toolmate.demo")) return false;
  return true;
}

const DEFAULT_PRESET_BUILDERS: ReadonlyArray<() => WorkingHoursConfig> = [
  // Preset 0: Weekdays 4 blocks, Sat 2 blocks, Sun off
  () => ({
    mode: "weekdays_weekend",
    timezone: WIB_TIMEZONE,
    days: {
      mon: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      tue: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      wed: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      thu: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      fri: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      sat: { enabled: true, blocks: ["08:00-10:00", "10:00-12:00"] },
      sun: { enabled: false, blocks: [] },
    },
  }),
  // Preset 1: Weekdays 3 blocks, Sat & Sun 2 blocks
  () => ({
    mode: "weekdays_weekend",
    timezone: WIB_TIMEZONE,
    days: {
      mon: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00"],
      },
      tue: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00"],
      },
      wed: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00"],
      },
      thu: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00"],
      },
      fri: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00"],
      },
      sat: { enabled: true, blocks: ["10:00-12:00", "13:00-15:00"] },
      sun: { enabled: true, blocks: ["10:00-12:00", "13:00-15:00"] },
    },
  }),
  // Preset 2: Weekdays afternoon/evening 4 blocks, Sat 2 blocks, Sun off
  () => ({
    mode: "weekdays_weekend",
    timezone: WIB_TIMEZONE,
    days: {
      mon: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00", "18:00-20:00"],
      },
      tue: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00", "18:00-20:00"],
      },
      wed: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00", "18:00-20:00"],
      },
      thu: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00", "18:00-20:00"],
      },
      fri: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00", "18:00-20:00"],
      },
      sat: { enabled: true, blocks: ["10:00-12:00", "15:00-17:00"] },
      sun: { enabled: false, blocks: [] },
    },
  }),
  // Preset 3: Weekdays 3 blocks, Sat 2 blocks, Sun off
  () => ({
    mode: "weekdays_weekend",
    timezone: WIB_TIMEZONE,
    days: {
      mon: {
        enabled: true,
        blocks: ["08:00-10:00", "13:00-15:00", "15:00-17:00"],
      },
      tue: {
        enabled: true,
        blocks: ["08:00-10:00", "13:00-15:00", "15:00-17:00"],
      },
      wed: {
        enabled: true,
        blocks: ["08:00-10:00", "13:00-15:00", "15:00-17:00"],
      },
      thu: {
        enabled: true,
        blocks: ["08:00-10:00", "13:00-15:00", "15:00-17:00"],
      },
      fri: {
        enabled: true,
        blocks: ["08:00-10:00", "13:00-15:00", "15:00-17:00"],
      },
      sat: { enabled: true, blocks: ["08:00-10:00", "13:00-15:00"] },
      sun: { enabled: false, blocks: [] },
    },
  }),
  // Preset 4: Custom (Wed off, works Sat-Sun)
  () => ({
    mode: "custom",
    timezone: WIB_TIMEZONE,
    days: {
      mon: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      tue: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      wed: { enabled: false, blocks: [] },
      thu: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      fri: {
        enabled: true,
        blocks: ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      sat: { enabled: true, blocks: ["08:00-10:00", "13:00-15:00"] },
      sun: { enabled: true, blocks: ["08:00-10:00", "13:00-15:00"] },
    },
  }),
  // Preset 5: Custom (Mon off, works Tue-Sun)
  () => ({
    mode: "custom",
    timezone: WIB_TIMEZONE,
    days: {
      mon: { enabled: false, blocks: [] },
      tue: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      wed: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      thu: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      fri: {
        enabled: true,
        blocks: ["10:00-12:00", "13:00-15:00", "15:00-17:00"],
      },
      sat: { enabled: true, blocks: ["10:00-12:00", "13:00-15:00"] },
      sun: { enabled: true, blocks: ["10:00-12:00", "13:00-15:00"] },
    },
  }),
];

export function buildDefaultWorkingHoursForTechnician(
  technicianId: string
): WorkingHoursConfig {
  let hash = 0;
  for (let i = 0; i < technicianId.length; i += 1) {
    hash = (hash * 31 + technicianId.charCodeAt(i)) >>> 0;
  }
  return DEFAULT_PRESET_BUILDERS[hash % DEFAULT_PRESET_BUILDERS.length]();
}

export function validateWorkingHoursPayload(
  raw: unknown
): WorkingHoursConfig | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const mode = obj.mode;
  if (
    mode !== "same_every_day" &&
    mode !== "weekdays_weekend" &&
    mode !== "custom"
  ) {
    return null;
  }

  const rawDays = obj.days;
  if (!rawDays || typeof rawDays !== "object" || Array.isArray(rawDays)) {
    return null;
  }
  const daysObj = rawDays as Record<string, unknown>;
  const normalizedDays = {} as Record<WeekdayKey, DayWorkingHours>;

  for (const key of WEEKDAY_KEYS) {
    const entry = daysObj[key];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return null;
    }
    const entryObj = entry as Record<string, unknown>;
    if (typeof entryObj.enabled !== "boolean") return null;
    if (!Array.isArray(entryObj.blocks)) return null;

    const validBlocks: string[] = [];
    for (const rawBlock of entryObj.blocks) {
      if (typeof rawBlock !== "string") return null;
      const parsed = parseBlockRange(rawBlock);
      if (!parsed) return null;
      validBlocks.push(parsed.normalized);
    }

    const sorted = sortBlocksChronologically(validBlocks);
    normalizedDays[key] = {
      enabled: entryObj.enabled && sorted.length > 0,
      blocks: entryObj.enabled ? sorted : [],
    };
  }

  return {
    mode,
    timezone: WIB_TIMEZONE,
    days: normalizedDays,
  };
}

export function resolveWorkingHoursConfig(
  technicianId: string,
  verificationProfile?: unknown
): WorkingHoursConfig {
  if (
    verificationProfile &&
    typeof verificationProfile === "object" &&
    !Array.isArray(verificationProfile)
  ) {
    const rawWh = (verificationProfile as Record<string, unknown>)
      .working_hours;
    const validated = validateWorkingHoursPayload(rawWh);
    if (validated) return validated;
  }
  return buildDefaultWorkingHoursForTechnician(technicianId);
}

export function extractDayOverrides(
  verificationProfile?: unknown
): Record<string, ScheduleDayOverride> {
  if (
    !verificationProfile ||
    typeof verificationProfile !== "object" ||
    Array.isArray(verificationProfile)
  ) {
    return {};
  }
  const raw = (verificationProfile as Record<string, unknown>)
    .schedule_day_overrides;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const out: Record<string, ScheduleDayOverride> = {};
  for (const [dateKey, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    if (!val || typeof val !== "object" || Array.isArray(val)) continue;
    const obj = val as Record<string, unknown>;
    out[dateKey] = {
      day_off: Boolean(obj.day_off),
      blocks: Array.isArray(obj.blocks)
        ? sortBlocksChronologically(
            obj.blocks.filter((b): b is string => typeof b === "string")
          )
        : undefined,
      updated_at:
        typeof obj.updated_at === "string" ? obj.updated_at : undefined,
    };
  }
  return out;
}

export function formatWorkingHoursSummary(config: WorkingHoursConfig): string {
  const enabledKeys = WEEKDAY_KEYS.filter(
    (k) => config.days[k]?.enabled && config.days[k].blocks.length > 0
  );
  if (enabledKeys.length === 0) return "Flexible hours";

  let minStart = Number.POSITIVE_INFINITY;
  let maxEnd = 0;
  for (const k of enabledKeys) {
    for (const blk of config.days[k].blocks) {
      const parsed = parseBlockRange(blk);
      if (!parsed) continue;
      if (parsed.startMinutes < minStart) minStart = parsed.startMinutes;
      if (parsed.endMinutes > maxEnd) maxEnd = parsed.endMinutes;
    }
  }

  const startLabel = Number.isFinite(minStart)
    ? `${pad2(Math.floor(minStart / 60))}:${pad2(minStart % 60)}`
    : "08:00";
  const endLabel =
    maxEnd > 0
      ? `${pad2(Math.floor(maxEnd / 60))}:${pad2(maxEnd % 60)}`
      : "17:00";

  let dayPart = enabledKeys.map((k) => WEEKDAY_LABELS[k]).join(", ");
  if (enabledKeys.length === 7) {
    dayPart = "Daily";
  } else if (
    enabledKeys.length === 6 &&
    !enabledKeys.includes("sun")
  ) {
    dayPart = "Mon–Sat";
  } else if (
    enabledKeys.length === 5 &&
    !enabledKeys.includes("sat") &&
    !enabledKeys.includes("sun")
  ) {
    dayPart = "Mon–Fri";
  }

  return `${dayPart} · ${startLabel} – ${endLabel}`;
}

const inFlightSlotEnsure = new Map<string, Promise<AvailabilitySlot[]>>();

/**
 * Idempotently materializes real availability_slots rows for dates in the
 * upcoming WIB window (Today..+6) that have zero rows yet, while preserving
 * all existing seed/legacy/edited rows and respecting explicit day_off overrides.
 * Serialized per technicianId in-process so concurrent GET requests never double-insert.
 */
export async function ensureUpcomingSlotsForTechnician(params: {
  admin: SupabaseClient;
  technicianId: string;
  workingHours: WorkingHoursConfig;
  dayOverrides?: Record<string, ScheduleDayOverride>;
  existingSlots: AvailabilitySlot[];
  activeSlotIds?: ReadonlySet<string>;
  referencedSlotIds?: ReadonlySet<string>;
  days?: number;
  now?: Date;
}): Promise<AvailabilitySlot[]> {
  const daysKey = params.days ?? 7;
  const inFlightKey = `${params.technicianId}:${daysKey}`;
  const pending = inFlightSlotEnsure.get(inFlightKey);
  if (pending) {
    return pending;
  }

  const run = (async (): Promise<AvailabilitySlot[]> => {
    const {
      admin,
      technicianId,
      workingHours,
      dayOverrides = {},
      existingSlots,
      activeSlotIds,
      referencedSlotIds,
      days = 7,
      now = new Date(),
    } = params;

    const dedupedExisting = deduplicateAvailabilitySlots(
      existingSlots.filter((slot) => slot.technician_id === technicianId),
      {
        technicianIdFallback: technicianId,
        activeSlotIds,
        referencedSlotIds,
      }
    );

    const dates = getNextWibDates(days, now);
    const existingDateKeys = new Set<string>();
    const existingStartMs = new Set<number>();

    for (const slot of dedupedExisting) {
      existingDateKeys.add(getWibDateKey(slot.slot_start));
      const ms = new Date(slot.slot_start).getTime();
      if (Number.isFinite(ms)) {
        existingStartMs.add(ms);
      }
    }

    const rowsToInsert: Array<{
      technician_id: string;
      slot_start: string;
      slot_end: string;
      is_locked: boolean;
      travel_buffer_minutes: number;
    }> = [];

    for (const dateOpt of dates) {
      // Skip if this date already has real rows (preserves seed/legacy/edited slots)
      if (existingDateKeys.has(dateOpt.dateKey)) continue;
      // Skip if technician explicitly marked this date as Day off
      if (dayOverrides[dateOpt.dateKey]?.day_off === true) continue;

      const dayCfg = workingHours.days[dateOpt.weekday];
      if (!dayCfg?.enabled || dayCfg.blocks.length === 0) continue;

      for (const block of sortBlocksChronologically(dayCfg.blocks)) {
        const range = wibBlockToIsoRange(dateOpt.dateKey, block);
        if (!range) continue;
        const startMs = new Date(range.slot_start).getTime();
        if (!Number.isFinite(startMs) || existingStartMs.has(startMs)) continue;

        existingStartMs.add(startMs);
        rowsToInsert.push({
          technician_id: technicianId,
          slot_start: range.slot_start,
          slot_end: range.slot_end,
          is_locked: false,
          travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
        });
      }
    }

    if (rowsToInsert.length === 0) {
      return dedupedExisting;
    }

    try {
      const { data, error } = await admin
        .from("availability_slots")
        .insert(rowsToInsert)
        .select(
          "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
        );

      if (!error && Array.isArray(data) && data.length > 0) {
        return deduplicateAvailabilitySlots(
          [...dedupedExisting, ...(data as AvailabilitySlot[])],
          {
            technicianIdFallback: technicianId,
            activeSlotIds,
            referencedSlotIds,
          }
        );
      }
    } catch {
      // Safe fallback for read-only or mock environments
    }

    return dedupedExisting;
  })();

  inFlightSlotEnsure.set(inFlightKey, run);
  try {
    return await run;
  } finally {
    if (inFlightSlotEnsure.get(inFlightKey) === run) {
      inFlightSlotEnsure.delete(inFlightKey);
    }
  }
}
