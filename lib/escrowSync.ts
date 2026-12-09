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
  refunded: boolean;
  escrow?: EscrowTransaction;
  booking?: Booking | null;
}

const TERMINAL_PROTECTED_ESCROW_STATUSES: readonly EscrowStatus[] = [
  "PAID_OUT",
  "REFUNDED",
  "DISPUTED",
];

const NON_DOWNGRADEABLE_ESCROW_STATUSES: readonly EscrowStatus[] = [
  "HELD_IN_ESCROW",
  "PAID_OUT",
  "REFUNDED",
  "DISPUTED",
];

const REFUNDABLE_ESCROW_STATUSES: readonly EscrowStatus[] = [
  "PENDING",
  "HELD_IN_ESCROW",
  "DISPUTED",
  "REFUNDED",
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
    return {
      found: false,
      settled: false,
      failedOrExpired: false,
      refunded: false,
    };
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
    normalizedStatus === "failure" ||
    (normalizedStatus === "capture" && normalizedFraud === "deny");
  const isRefunded =
    normalizedStatus === "refund" || normalizedStatus === "partial_refund";

  let nextEscrowStatus: EscrowStatus = tx.status;
  let downgradeBlocked = false;

  if (isSettled) {
    if (!TERMINAL_PROTECTED_ESCROW_STATUSES.includes(tx.status)) {
      nextEscrowStatus = "HELD_IN_ESCROW";
    } else if (tx.status !== "PAID_OUT") {
      downgradeBlocked = true;
    }
  } else if (isExpired) {
    if (tx.status === "PENDING" || tx.status === "EXPIRED") {
      nextEscrowStatus = "EXPIRED";
    } else if (NON_DOWNGRADEABLE_ESCROW_STATUSES.includes(tx.status)) {
      downgradeBlocked = true;
    }
  } else if (isFailed) {
    if (tx.status === "PENDING" || tx.status === "FAILED") {
      nextEscrowStatus = "FAILED";
    } else if (NON_DOWNGRADEABLE_ESCROW_STATUSES.includes(tx.status)) {
      downgradeBlocked = true;
    }
  } else if (isRefunded) {
    if (REFUNDABLE_ESCROW_STATUSES.includes(tx.status)) {
      nextEscrowStatus = "REFUNDED";
    } else {
      downgradeBlocked = true;
    }
  }

  const noteParts: string[] = [];
  if (normalizedFraud) {
    noteParts.push(`fraud_status:${normalizedFraud}`);
  }
  if (downgradeBlocked) {
    noteParts.push(`ignored_downgrade:${normalizedStatus}_while_${tx.status}`);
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
    ...(noteParts.length > 0 ? { note: noteParts.join(" | ") } : {}),
  };

  const nextLog = appendAuditLog(tx.webhook_event_log, auditEntry);

  let updateRes = await admin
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

  if (isMissingColumnError(updateRes.error)) {
    updateRes = await admin
      .from("escrow_transactions")
      .update({
        status: nextEscrowStatus,
        updated_at: nowIso,
      })
      .eq("id", tx.id)
      .select("*")
      .single();
  }

  const { data: updatedTx, error: txUpdateErr } = updateRes;
  if (txUpdateErr) {
    throw new Error(
      txUpdateErr.message || "Failed to update escrow transaction from Midtrans."
    );
  }

  const { data: bookingRow } = await admin
    .from("bookings")
    .select("*")
    .eq("id", tx.booking_id)
    .maybeSingle();

  let syncedBooking = (bookingRow as Booking | null) ?? null;

  if (
    isSettled &&
    nextEscrowStatus === "HELD_IN_ESCROW" &&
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
  } else if (
    isRefunded &&
    normalizedStatus === "refund" &&
    nextEscrowStatus === "REFUNDED" &&
    syncedBooking &&
    syncedBooking.status !== "COMPLETED" &&
    syncedBooking.status !== "HANDOVER_COMPLETED" &&
    syncedBooking.status !== "CANCELLED"
  ) {
    const { data: updatedBooking } = await admin
      .from("bookings")
      .update({
        status: "CANCELLED",
        updated_at: nowIso,
      })
      .eq("id", syncedBooking.id)
      .eq("status", syncedBooking.status)
      .select("*")
      .single();

    if (updatedBooking) {
      syncedBooking = updatedBooking as Booking;
    }

    await admin
      .from("availability_slots")
      .update({ is_locked: false })
      .eq("id", syncedBooking.slot_id);
  }

  return {
    found: true,
    settled:
      isSettled &&
      (nextEscrowStatus === "HELD_IN_ESCROW" || tx.status === "PAID_OUT"),
    failedOrExpired:
      (isExpired || isFailed) &&
      (nextEscrowStatus === "EXPIRED" || nextEscrowStatus === "FAILED"),
    refunded: isRefunded && nextEscrowStatus === "REFUNDED",
    escrow: (updatedTx as EscrowTransaction | null) ?? {
      ...tx,
      status: nextEscrowStatus,
      webhook_event_log: nextLog,
    },
    booking: syncedBooking,
  };
}
