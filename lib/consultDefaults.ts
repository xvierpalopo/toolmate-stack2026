import type { SupabaseClient } from "@supabase/supabase-js";
import { canUseOnlineConsult, ONLINE_CONSULT_FEE_IDR } from "@/lib/consultSafety";
import { isValidUuid } from "@/lib/supabase";
import type {
  HandyTriageResult,
  ServiceRequest,
  TradeCategory,
} from "@/types/database";

export const ONLINE_CONSULT_ORDER_PREFIX = "TM-CONS-";

export type HazardFlagCategory =
  | "live_electrical"
  | "water_near_socket"
  | "gas_or_burning"
  | "other";

export interface HazardFlagCategoryOption {
  value: HazardFlagCategory;
  label: string;
  defaultNote: string;
}

export const HAZARD_FLAG_CATEGORY_OPTIONS: readonly HazardFlagCategoryOption[] = [
  {
    value: "live_electrical",
    label: "Live electrical / exposed wiring",
    defaultNote:
      "Switch off the room or main breaker if safe and dry to reach, and stay clear of exposed wires.",
  },
  {
    value: "water_near_socket",
    label: "Water near power socket",
    defaultNote:
      "Switch off the nearby breaker if safe and dry, do not touch wet plugs, and shut the water valve.",
  },
  {
    value: "gas_or_burning",
    label: "Gas leak / burning smell",
    defaultNote:
      "Turn off the gas regulator or breaker, open windows, avoid switches or flames, and step outside.",
  },
  {
    value: "other",
    label: "Other",
    defaultNote:
      "Pause any hands-on check, keep people and pets away from the area, and wait for a verified on-site technician.",
  },
];

export interface UserHazardFlag {
  flagged: true;
  source: "homeowner_override";
  reason?: string;
  flagged_at: string;
  flagged_by_id?: string;
  flagged_by_name?: string;
}

export interface ConsultHazardFlag {
  flagged: true;
  source: "technician_consult";
  category: HazardFlagCategory;
  stabilization_note: string;
  flagged_by_id: string;
  flagged_by_name: string;
  flagged_at: string;
}

export interface BookingHazardFlag {
  flagged: true;
  source: "technician_booking";
  category: HazardFlagCategory;
  stabilization_note: string;
  flagged_by_id: string;
  flagged_by_name: string;
  flagged_at: string;
}

export type OnlineConsultStatus =
  | "PENDING_PAYMENT"
  | "WAITING_TECH"
  | "ACTIVE"
  | "COMPLETED_DIY"
  | "ESCALATED"
  | "HAZARD_FLAGGED";

export type OnlineConsultPaymentStatus =
  | "PENDING"
  | "PAID"
  | "EXPIRED"
  | "FAILED";

export interface OnlineConsultMessage {
  id: string;
  sender_role: "homeowner" | "technician" | "system";
  sender_name: string;
  content: string;
  created_at: string;
}

export interface OnlineConsultDiyRating {
  rating: number;
  comment?: string;
  submitted_at: string;
}

export interface OnlineConsultRecord {
  status: OnlineConsultStatus;
  amount: 15000;
  trade_category: TradeCategory;
  order_id?: string;
  payment_status?: OnlineConsultPaymentStatus;
  paid_at?: string;
  credit_redeemed?: boolean;
  credit_booking_id?: string;
  credit_reserved_booking_id?: string | null;
  technician_id?: string;
  technician_name?: string;
  declined_by: string[];
  messages: OnlineConsultMessage[];
  diy_rating?: OnlineConsultDiyRating;
  hazard_flag?: ConsultHazardFlag;
  created_at: string;
  updated_at: string;
}

/**
 * Deterministic default opt-in for pilot technicians (~50% ON in multi-tech hubs,
 * ensuring at least 1 ON per category ac/plumbing/electrical in every city that has it).
 */
export const DEFAULT_ONLINE_CONSULT_BY_TECH_ID: Record<string, boolean> = {
  // Depok (3/6 DB pros ON = 50%, 1 ON per category)
  "22222222-2222-4222-8222-222222222201": true, // Pak Budi (ac)
  "22222222-2222-4222-8222-222222222202": false, // Mas Andi (ac)
  "22222222-2222-4222-8222-222222222225": true, // Bang Reza (ac fallback)
  "22222222-2222-4222-8222-222222222203": true, // Agus Santoso (plumbing)
  "22222222-2222-4222-8222-222222222204": false, // Dedi Kurniawan (plumbing)
  "22222222-2222-4222-8222-222222222205": true, // Rizal Hidayat (electrical)
  "22222222-2222-4222-8222-222222222206": false, // Yusuf Rahman (electrical)
  // Bandung (3/6 pros ON = 50%, 1 ON per category)
  "22222222-2222-4222-8222-222222222207": true, // Kang Dadan (ac)
  "22222222-2222-4222-8222-222222222208": false, // Kang Asep (ac)
  "22222222-2222-4222-8222-222222222209": true, // Pak Hendra (plumbing)
  "22222222-2222-4222-8222-222222222210": false, // Kang Rian (plumbing)
  "22222222-2222-4222-8222-222222222211": true, // Pak Taufik (electrical)
  "22222222-2222-4222-8222-222222222212": false, // Kang Ilham (electrical)
  // Single-per-category cities (>=1 ON per available category in each city)
  "22222222-2222-4222-8222-222222222213": true, // Bang Irfan (Jakarta Selatan, ac)
  "22222222-2222-4222-8222-222222222214": true, // Pak Wahyu (Jakarta Selatan, electrical)
  "22222222-2222-4222-8222-222222222215": true, // Mas Fajar (Tangerang, plumbing)
  "22222222-2222-4222-8222-222222222216": true, // Pak Slamet (Tangerang, ac)
  "22222222-2222-4222-8222-222222222217": true, // Bang Roni (Bekasi, electrical)
  "22222222-2222-4222-8222-222222222218": true, // Mas Eko (Bekasi, plumbing)
  "22222222-2222-4222-8222-222222222219": true, // Kang Ujang (Bogor, ac)
  "22222222-2222-4222-8222-222222222220": true, // Pak Maman (Bogor, plumbing)
  "22222222-2222-4222-8222-222222222221": true, // Kang Cecep (Bogor, electrical)
  "22222222-2222-4222-8222-222222222222": true, // Kang Ridwan (Cianjur, ac)
  "22222222-2222-4222-8222-222222222223": true, // Pak Yayan (Cianjur, plumbing)
  "22222222-2222-4222-8222-222222222224": true, // Kang Deni (Cianjur, electrical)
};

export function resolveAcceptsOnlineConsult(
  techId: string,
  verificationProfile?: unknown,
  isVerified = true
): boolean {
  if (!isVerified) return false;
  if (
    verificationProfile &&
    typeof verificationProfile === "object" &&
    !Array.isArray(verificationProfile)
  ) {
    const explicit = (verificationProfile as Record<string, unknown>)
      .accepts_online_consult;
    if (typeof explicit === "boolean") {
      return explicit;
    }
  }
  if (techId in DEFAULT_ONLINE_CONSULT_BY_TECH_ID) {
    return DEFAULT_ONLINE_CONSULT_BY_TECH_ID[techId];
  }
  let hash = 0;
  for (let i = 0; i < techId.length; i += 1) {
    hash = (hash + techId.charCodeAt(i)) % 1009;
  }
  return hash % 2 === 0;
}

export function isOnlineConsultOrderId(orderId: string): boolean {
  return orderId.trim().startsWith(ONLINE_CONSULT_ORDER_PREFIX);
}

export function isValidHazardFlagCategory(
  val: unknown
): val is HazardFlagCategory {
  return (
    val === "live_electrical" ||
    val === "water_near_socket" ||
    val === "gas_or_burning" ||
    val === "other"
  );
}

export function getHazardCategoryLabel(category: HazardFlagCategory): string {
  return (
    HAZARD_FLAG_CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label ??
    "Safety Hazard"
  );
}

export function extractOnlineConsult(
  triageJson: unknown
): OnlineConsultRecord | null {
  if (!triageJson || typeof triageJson !== "object" || Array.isArray(triageJson)) {
    return null;
  }
  const raw = (triageJson as Record<string, unknown>).online_consult;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.status !== "string") return null;
  const nowIso = new Date().toISOString();
  const trade: TradeCategory =
    obj.trade_category === "plumbing" || obj.trade_category === "electrical"
      ? obj.trade_category
      : "ac";
  return {
    ...(obj as unknown as OnlineConsultRecord),
    amount: 15000,
    trade_category: trade,
    declined_by: Array.isArray(obj.declined_by)
      ? obj.declined_by.filter((v): v is string => typeof v === "string")
      : [],
    messages: Array.isArray(obj.messages)
      ? (obj.messages as OnlineConsultMessage[])
      : [],
    created_at: typeof obj.created_at === "string" ? obj.created_at : nowIso,
    updated_at: typeof obj.updated_at === "string" ? obj.updated_at : nowIso,
  };
}

export function extractUserHazardFlag(
  triageJson: unknown
): UserHazardFlag | null {
  if (!triageJson || typeof triageJson !== "object" || Array.isArray(triageJson)) {
    return null;
  }
  const raw = (triageJson as Record<string, unknown>).user_hazard_flag;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (obj.flagged !== true) return null;
  return obj as unknown as UserHazardFlag;
}

export function extractBookingHazardFlag(
  issueReport: unknown
): BookingHazardFlag | null {
  if (
    !issueReport ||
    typeof issueReport !== "object" ||
    Array.isArray(issueReport)
  ) {
    return null;
  }
  const raw = (issueReport as Record<string, unknown>).hazard_flag;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (obj.flagged !== true) return null;
  return obj as unknown as BookingHazardFlag;
}

export function isTriageHighRisk(triageJson: unknown): boolean {
  if (!triageJson || typeof triageJson !== "object" || Array.isArray(triageJson)) {
    return false;
  }
  const triage = triageJson as Partial<HandyTriageResult>;
  if (!canUseOnlineConsult(triage).allowed) return true;
  if (extractUserHazardFlag(triageJson)?.flagged) return true;
  if (extractOnlineConsult(triageJson)?.hazard_flag?.flagged) return true;
  return false;
}

/**
 * Server-authoritative check for Rp 15,000 Online Consult credit.
 * Deliberately stays true even when the consult ended in HAZARD_FLAGGED
 * so homeowners never lose their paid Rp 15,000 credit.
 */
export function isConsultCreditEligible(
  triageJson: unknown,
  forBookingId?: string | null
): boolean {
  const consult = extractOnlineConsult(triageJson);
  if (!consult) return false;
  if (consult.payment_status !== "PAID" || consult.credit_redeemed === true) {
    return false;
  }
  if (consult.credit_reserved_booking_id) {
    return Boolean(
      forBookingId && consult.credit_reserved_booking_id === forBookingId
    );
  }
  return true;
}

/**
 * Strips server-controlled consult/credit fields from client-supplied triage JSON
 * before persisting to `service_requests.ai_triage_json`.
 */
export function stripClientControlledTriageFields(
  raw: unknown
): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const clean: Record<string, unknown> = {
    ...(raw as Record<string, unknown>),
  };
  delete clean.online_consult;
  delete clean.consult_credit_idr;
  delete clean.credit_redeemed;
  delete clean.credit_reserved_booking_id;
  return clean;
}

export function mergeTriageJson(
  existing: unknown,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const base =
    existing && typeof existing === "object" && !Array.isArray(existing)
      ? (existing as Record<string, unknown>)
      : {};
  return {
    ...base,
    ...patch,
  };
}

export function mergeOnlineConsultIntoTriage(
  existingTriage: unknown,
  consultPatch: Partial<OnlineConsultRecord>,
  fallbackTrade: TradeCategory = "ac"
): Record<string, unknown> {
  const baseTriage =
    existingTriage &&
    typeof existingTriage === "object" &&
    !Array.isArray(existingTriage)
      ? (existingTriage as Record<string, unknown>)
      : {};
  const existingConsult = extractOnlineConsult(baseTriage);
  const nowIso = new Date().toISOString();
  const trade: TradeCategory =
    consultPatch.trade_category ??
    existingConsult?.trade_category ??
    (baseTriage.trade_category === "plumbing" ||
    baseTriage.trade_category === "electrical"
      ? (baseTriage.trade_category as TradeCategory)
      : fallbackTrade);

  const mergedConsult: OnlineConsultRecord = {
    status: existingConsult?.status ?? "PENDING_PAYMENT",
    amount: 15000,
    trade_category: trade,
    declined_by: existingConsult?.declined_by ?? [],
    messages: existingConsult?.messages ?? [],
    created_at: existingConsult?.created_at ?? nowIso,
    updated_at: nowIso,
    ...(existingConsult ?? {}),
    ...consultPatch,
  };

  return {
    ...baseTriage,
    online_consult: mergedConsult,
  };
}

export function getHandyChatModels(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  return Array.from(
    new Set([
      primary,
      "gemini-3.5-flash",
      "gemini-2.0-flash",
      "gemini-3.1-flash-lite",
      "gemini-3.6-flash",
    ])
  );
}

export async function countAvailableOnlineConsultants(
  admin: SupabaseClient,
  category: TradeCategory
): Promise<number> {
  const { data, error } = await admin
    .from("technicians")
    .select("id, is_verified, verification_profile")
    .eq("trade_category", category);

  if (error || !Array.isArray(data)) return 0;

  return data.filter((row) => {
    const rec = row as {
      id?: unknown;
      is_verified?: unknown;
      verification_profile?: unknown;
    };
    return (
      Boolean(rec.is_verified) &&
      resolveAcceptsOnlineConsult(
        String(rec.id ?? ""),
        rec.verification_profile,
        true
      )
    );
  }).length;
}

export async function findServiceRequestByConsultOrderId(
  admin: SupabaseClient,
  orderId: string,
  requestIdHint?: string | null
): Promise<ServiceRequest | null> {
  const target = orderId.trim();
  if (!target) return null;

  if (requestIdHint && isValidUuid(requestIdHint)) {
    const { data: directRow } = await admin
      .from("service_requests")
      .select("*")
      .eq("id", requestIdHint.trim())
      .maybeSingle();

    if (directRow) {
      const consult = extractOnlineConsult(
        (directRow as ServiceRequest).ai_triage_json
      );
      if (consult?.order_id === target) {
        return directRow as ServiceRequest;
      }
    }
  }

  const { data: rows, error } = await admin
    .from("service_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !Array.isArray(rows)) return null;

  for (const row of rows) {
    const req = row as ServiceRequest;
    const consult = extractOnlineConsult(req.ai_triage_json);
    if (consult?.order_id === target) {
      return req;
    }
  }

  return null;
}

export interface SyncOnlineConsultMidtransResult {
  found: boolean;
  settled: boolean;
  failedOrExpired: boolean;
  request?: ServiceRequest;
  consult?: OnlineConsultRecord;
}

export async function syncOnlineConsultMidtransStatus(
  admin: SupabaseClient,
  input: {
    orderId: string;
    requestId?: string | null;
    transactionStatus: string;
    fraudStatus?: string;
    source: "midtrans_webhook" | "midtrans_status_poll";
  }
): Promise<SyncOnlineConsultMidtransResult> {
  const reqRow = await findServiceRequestByConsultOrderId(
    admin,
    input.orderId,
    input.requestId
  );

  if (!reqRow) {
    return {
      found: false,
      settled: false,
      failedOrExpired: false,
    };
  }

  const existing = extractOnlineConsult(reqRow.ai_triage_json);
  if (!existing) {
    return {
      found: false,
      settled: false,
      failedOrExpired: false,
    };
  }

  const normalizedStatus = input.transactionStatus.trim().toLowerCase();
  const normalizedFraud = input.fraudStatus?.trim().toLowerCase();
  const isSettled =
    normalizedStatus === "settlement" ||
    (normalizedStatus === "capture" &&
      (!normalizedFraud || normalizedFraud === "accept"));
  const isExpired = normalizedStatus === "expire";
  const isFailed =
    normalizedStatus === "cancel" ||
    normalizedStatus === "deny" ||
    normalizedStatus === "failure" ||
    (normalizedStatus === "capture" && normalizedFraud === "deny");

  // Idempotent guard: once PAID, never downgrade or duplicate payment messages
  if (existing.payment_status === "PAID") {
    return {
      found: true,
      settled: true,
      failedOrExpired: false,
      request: reqRow,
      consult: existing,
    };
  }

  const nowIso = new Date().toISOString();

  if (isSettled) {
    const hasPaidNotice = existing.messages.some(
      (m) =>
        m.sender_role === "system" &&
        m.content.toLowerCase().includes("payment confirmed")
    );
    const nextMessages: OnlineConsultMessage[] = hasPaidNotice
      ? existing.messages
      : [
          ...existing.messages,
          {
            id: `sys-${
              typeof globalThis.crypto?.randomUUID === "function"
                ? globalThis.crypto.randomUUID().slice(0, 8)
                : Math.random().toString(36).slice(2, 10)
            }`,
            sender_role: "system",
            sender_name: "ToolMate",
            content:
              "Payment confirmed (Rp 15,000). Waiting for a verified specialist to join your consultation.",
            created_at: nowIso,
          },
        ];

    const nextStatus: OnlineConsultStatus =
      existing.status === "PENDING_PAYMENT" ? "WAITING_TECH" : existing.status;

    const mergedTriage = mergeOnlineConsultIntoTriage(reqRow.ai_triage_json, {
      status: nextStatus,
      payment_status: "PAID",
      paid_at: existing.paid_at ?? nowIso,
      messages: nextMessages,
      updated_at: nowIso,
    });

    await admin
      .from("service_requests")
      .update({ ai_triage_json: mergedTriage })
      .eq("id", reqRow.id);

    const updatedConsult = extractOnlineConsult(mergedTriage) ?? existing;
    return {
      found: true,
      settled: true,
      failedOrExpired: false,
      request: {
        ...reqRow,
        ai_triage_json: mergedTriage as unknown as HandyTriageResult,
      },
      consult: updatedConsult,
    };
  }

  if (isExpired || isFailed) {
    const nextPaymentStatus: OnlineConsultPaymentStatus = isExpired
      ? "EXPIRED"
      : "FAILED";
    const mergedTriage = mergeOnlineConsultIntoTriage(reqRow.ai_triage_json, {
      payment_status: nextPaymentStatus,
      updated_at: nowIso,
    });
    await admin
      .from("service_requests")
      .update({ ai_triage_json: mergedTriage })
      .eq("id", reqRow.id);

    const updatedConsult = extractOnlineConsult(mergedTriage) ?? existing;
    return {
      found: true,
      settled: false,
      failedOrExpired: true,
      request: {
        ...reqRow,
        ai_triage_json: mergedTriage as unknown as HandyTriageResult,
      },
      consult: updatedConsult,
    };
  }

  return {
    found: true,
    settled: false,
    failedOrExpired: false,
    request: reqRow,
    consult: existing,
  };
}

const inFlightCreditReservations = new Map<string, string>();

export async function reserveConsultCredit(
  admin: SupabaseClient,
  requestId: string,
  bookingId: string
): Promise<boolean> {
  if (!isValidUuid(requestId) || !isValidUuid(bookingId)) return false;

  const existingInFlight = inFlightCreditReservations.get(requestId);
  if (existingInFlight && existingInFlight !== bookingId) {
    return false;
  }
  inFlightCreditReservations.set(requestId, bookingId);

  try {
    const { data: reqRow } = await admin
      .from("service_requests")
      .select("id, ai_triage_json")
      .eq("id", requestId)
      .maybeSingle();

    if (!reqRow) return false;
    const triage = (reqRow as Pick<ServiceRequest, "ai_triage_json">)
      .ai_triage_json;
    const consult = extractOnlineConsult(triage);
    if (!consult || consult.payment_status !== "PAID" || consult.credit_redeemed === true) {
      return false;
    }

    if (
      consult.credit_reserved_booking_id &&
      consult.credit_reserved_booking_id !== bookingId
    ) {
      const { data: holderBooking } = await admin
        .from("bookings")
        .select("id, status")
        .eq("id", consult.credit_reserved_booking_id)
        .maybeSingle();
      const holderStatus = String(holderBooking?.status ?? "");
      if (
        holderBooking &&
        holderStatus !== "CANCELLED" &&
        holderStatus !== "REFUNDED"
      ) {
        return false;
      }
    }

    if (consult.credit_reserved_booking_id === bookingId) {
      return true;
    }

    const nowIso = new Date().toISOString();
    const mergedTriage = mergeOnlineConsultIntoTriage(triage, {
      credit_reserved_booking_id: bookingId,
      updated_at: nowIso,
    });

    const { error: updErr } = await admin
      .from("service_requests")
      .update({ ai_triage_json: mergedTriage })
      .eq("id", requestId);

    return !updErr;
  } finally {
    if (inFlightCreditReservations.get(requestId) === bookingId) {
      inFlightCreditReservations.delete(requestId);
    }
  }
}

export async function releaseConsultCreditReservation(
  admin: SupabaseClient,
  requestId: string,
  bookingId: string
): Promise<void> {
  if (!isValidUuid(requestId) || !isValidUuid(bookingId)) return;
  const { data: reqRow } = await admin
    .from("service_requests")
    .select("id, ai_triage_json")
    .eq("id", requestId)
    .maybeSingle();

  if (!reqRow) return;
  const triage = (reqRow as Pick<ServiceRequest, "ai_triage_json">)
    .ai_triage_json;
  const consult = extractOnlineConsult(triage);
  if (
    !consult ||
    consult.credit_redeemed === true ||
    consult.credit_reserved_booking_id !== bookingId
  ) {
    return;
  }

  const nowIso = new Date().toISOString();
  const mergedTriage = mergeOnlineConsultIntoTriage(triage, {
    credit_reserved_booking_id: null,
    updated_at: nowIso,
  });

  await admin
    .from("service_requests")
    .update({ ai_triage_json: mergedTriage })
    .eq("id", requestId);
}

export async function markConsultCreditRedeemed(
  admin: SupabaseClient,
  requestId: string,
  bookingId: string
): Promise<void> {
  if (!isValidUuid(requestId) || !isValidUuid(bookingId)) return;
  const { data: reqRow } = await admin
    .from("service_requests")
    .select("id, ai_triage_json")
    .eq("id", requestId)
    .maybeSingle();

  if (!reqRow) return;
  const triage = (reqRow as Pick<ServiceRequest, "ai_triage_json">)
    .ai_triage_json;
  if (!isConsultCreditEligible(triage, bookingId)) return;

  const nowIso = new Date().toISOString();
  const mergedTriage = mergeOnlineConsultIntoTriage(triage, {
    credit_redeemed: true,
    credit_booking_id: bookingId,
    credit_reserved_booking_id: bookingId,
    updated_at: nowIso,
  });

  await admin
    .from("service_requests")
    .update({ ai_triage_json: mergedTriage })
    .eq("id", requestId);
}

export { ONLINE_CONSULT_FEE_IDR };
