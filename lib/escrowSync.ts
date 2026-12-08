import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Booking,
  EscrowAuditEvent,
  EscrowStatus,
  EscrowTransaction,
} from "@/types/database";

export function isMissingColumnError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  return error.code === "PGRST204" || error.code === "42703";
}

export function normalizeAuditLog(raw: unknown): EscrowAuditEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (entry): entry is EscrowAuditEvent =>
      Boolean(entry) && typeof entry === "object" && !Array.isArray(entry)
  );
}

export function appendAuditLog(
  existing: unknown,
  entry: EscrowAuditEvent
): EscrowAuditEvent[] {
  return [...normalizeAuditLog(existing), entry];
}

export interface SyncMidtransUpdateInput {
  orderId: string;
  transactionId?: string | null;
  transactionStatus: string;
  fraudStatus?: string;
  statusCode?: string;
  grossAmount?: string;
  paymentType?: string;
  source: "midtrans_webhook" | "midtrans_status_poll";
}

export interface SyncMidtransUpdateResult {
  found: boolean;
  settled: boolean;
  failedOrExpired: boolean;
  escrow?: EscrowTransaction;
  booking?: Booking | null;
}

const TERMINAL_PROTECTED_ESCROW_STATUSES: readonly EscrowStatus[] = [
  "PAID_OUT",
  "REFUNDED",
  "DISPUTED",
];

export async function syncMidtransTransactionUpdate(
  admin: SupabaseClient,
  input: SyncMidtransUpdateInput
): Promise<SyncMidtransUpdateResult> {
  const { data: txRow, error: txErr } = await admin
    .from("escrow_transactions")
    .select("*")
    .eq("gateway_order_id", input.orderId)
    .maybeSingle();

  if (txErr || !txRow) {
    return { found: false, settled: false, failedOrExpired: false };
  }

  const tx = txRow as EscrowTransaction;
  const nowIso = new Date().toISOString();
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
    normalizedStatus === "failure";

  let nextEscrowStatus: EscrowStatus = tx.status;
  if (isSettled) {
    if (!TERMINAL_PROTECTED_ESCROW_STATUSES.includes(tx.status)) {
      nextEscrowStatus = "HELD_IN_ESCROW";
    }
  } else if (isExpired) {
    if (tx.status === "PENDING") {
      nextEscrowStatus = "EXPIRED";
    }
  } else if (isFailed) {
    if (tx.status === "PENDING") {
      nextEscrowStatus = "FAILED";
    }
  }

  const auditEntry: EscrowAuditEvent = {
    event: input.source,
    actor_role: "gateway",
    timestamp: nowIso,
    amount: tx.amount,
    stage: tx.stage,
    gateway_order_id: input.orderId,
    gateway_transaction_id:
      input.transactionId ?? tx.gateway_transaction_id ?? null,
    transaction_status: normalizedStatus,
    ...(normalizedFraud ? { note: `fraud_status:${normalizedFraud}` } : {}),
  };

  const nextLog = appendAuditLog(tx.webhook_event_log, auditEntry);

  const { data: updatedTx } = await admin
    .from("escrow_transactions")
    .update({
      status: nextEscrowStatus,
      gateway_transaction_id:
        input.transactionId ?? tx.gateway_transaction_id ?? null,
      actor_role: "gateway",
      webhook_event_log: nextLog,
      updated_at: nowIso,
    })
    .eq("id", tx.id)
    .select("*")
    .single();

  const { data: bookingRow } = await admin
    .from("bookings")
    .select("*")
    .eq("id", tx.booking_id)
    .maybeSingle();

  let syncedBooking = (bookingRow as Booking | null) ?? null;

  if (
    isSettled &&
    tx.stage === "REPAIR_BALANCE" &&
    syncedBooking?.status === "QUOTE_SENT"
  ) {
    const { data: updatedBooking } = await admin
      .from("bookings")
      .update({
        status: "IN_PROGRESS",
        remaining_amount: tx.amount,
        updated_at: nowIso,
      })
      .eq("id", syncedBooking.id)
      .eq("status", "QUOTE_SENT")
      .select("*")
      .single();

    if (updatedBooking) {
      syncedBooking = updatedBooking as Booking;
    }
  }

  return {
    found: true,
    settled: isSettled,
    failedOrExpired: isExpired || isFailed,
    escrow: (updatedTx as EscrowTransaction | null) ?? {
      ...tx,
      status: nextEscrowStatus,
      webhook_event_log: nextLog,
    },
    booking: syncedBooking,
  };
}
