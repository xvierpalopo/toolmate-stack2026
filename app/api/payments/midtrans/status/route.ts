import { apiError, createSupabaseAdmin } from "@/lib/supabase";
import { getMidtransTransactionStatus } from "@/lib/midtrans";
import {
  hasSettlementAuditEvent,
  syncMidtransTransactionUpdate,
} from "@/lib/escrowSync";
import {
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import type { Booking, EscrowTransaction } from "@/types/database";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const orderId = url.searchParams.get("orderId")?.trim() || "";

    if (!orderId) {
      return apiError(
        "Missing orderId query parameter.",
        "MISSING_ORDER_ID",
        400
      );
    }

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;

    if (auth.user) {
      const { data: ownedTx, error: ownedTxErr } = await admin
        .from("escrow_transactions")
        .select("id, booking_id")
        .eq("gateway_order_id", orderId)
        .maybeSingle();

      if (ownedTxErr) {
        return apiError(
          "Failed to verify transaction ownership.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!ownedTx) {
        return apiError(
          "Escrow transaction not found for orderId.",
          "ORDER_NOT_FOUND",
          404
        );
      }

      const { data: ownedBooking, error: ownedBookingErr } = await admin
        .from("bookings")
        .select("id, request_id, technician_id")
        .eq("id", ownedTx.booking_id)
        .maybeSingle();

      if (ownedBookingErr) {
        return apiError(
          "Failed to verify booking ownership.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!ownedBooking) {
        return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
      }

      const forbidden = await assertBookingParticipant(
        admin,
        ownedBooking as Booking,
        auth.user.id,
        "participant"
      );
      if (forbidden) return forbidden;
    }

    // Idempotent fast-path: if this order is already settled/held/paid out (or settlement already logged),
    // return current state immediately without re-polling Midtrans or duplicating webhook_event_log rows.
    const { data: existingTxRow } = await admin
      .from("escrow_transactions")
      .select("*")
      .eq("gateway_order_id", orderId)
      .maybeSingle();

    const existingTx = (existingTxRow as EscrowTransaction | null) ?? null;
    if (
      existingTx &&
      (existingTx.status === "HELD_IN_ESCROW" ||
        existingTx.status === "PAID_OUT" ||
        hasSettlementAuditEvent(existingTx.webhook_event_log, orderId))
    ) {
      const { data: bookingRow } = await admin
        .from("bookings")
        .select("*")
        .eq("id", existingTx.booking_id)
        .maybeSingle();

      let syncedBooking = (bookingRow as Booking | null) ?? null;
      if (
        existingTx.stage === "REPAIR_BALANCE" &&
        syncedBooking?.status === "QUOTE_SENT"
      ) {
        const { data: updatedBooking } = await admin
          .from("bookings")
          .update({
            status: "IN_PROGRESS",
            remaining_amount: existingTx.amount,
            updated_at: new Date().toISOString(),
          })
          .eq("id", syncedBooking.id)
          .eq("status", "QUOTE_SENT")
          .select("*")
          .single();

        if (updatedBooking) {
          syncedBooking = updatedBooking as Booking;
        }
      }

      return Response.json(
        {
          ok: true,
          mode: "midtrans_sandbox",
          orderId,
          transactionStatus: "settlement",
          escrowStatus: existingTx.status,
          bookingStatus: syncedBooking?.status ?? null,
          settled: true,
          escrow: existingTx,
          booking: syncedBooking,
        },
        { status: 200 }
      );
    }

    const statusRes = await getMidtransTransactionStatus(orderId);

    if (statusRes.ok && statusRes.transaction_status) {
      const syncResult = await syncMidtransTransactionUpdate(admin, {
        orderId,
        transactionId: statusRes.transaction_id ?? null,
        transactionStatus: statusRes.transaction_status,
        fraudStatus: statusRes.fraud_status,
        statusCode: statusRes.status_code,
        grossAmount: statusRes.gross_amount,
        paymentType: statusRes.payment_type,
        source: "midtrans_status_poll",
      });

      return Response.json(
        {
          ok: true,
          mode: statusRes.mode,
          orderId,
          transactionStatus: statusRes.transaction_status,
          escrowStatus: syncResult.escrow?.status ?? null,
          bookingStatus: syncResult.booking?.status ?? null,
          settled: syncResult.settled,
          escrow: syncResult.escrow ?? null,
          booking: syncResult.booking ?? null,
        },
        { status: 200 }
      );
    }

    // Fallback: return local escrow/booking state cleanly if Midtrans is unavailable or in local_fallback
    const { data: txRow } = await admin
      .from("escrow_transactions")
      .select("*")
      .eq("gateway_order_id", orderId)
      .maybeSingle();

    const escrow = (txRow as EscrowTransaction | null) ?? null;
    let booking: Booking | null = null;
    if (escrow) {
      const { data: bookingRow } = await admin
        .from("bookings")
        .select("*")
        .eq("id", escrow.booking_id)
        .maybeSingle();
      booking = (bookingRow as Booking | null) ?? null;
    }

    return Response.json(
      {
        ok: true,
        mode: statusRes.mode,
        ...(statusRes.reason ? { reason: statusRes.reason } : {}),
        orderId,
        transactionStatus: escrow ? escrow.status.toLowerCase() : "unknown",
        escrowStatus: escrow?.status ?? null,
        bookingStatus: booking?.status ?? null,
        settled:
          escrow?.status === "HELD_IN_ESCROW" || escrow?.status === "PAID_OUT",
        escrow,
        booking,
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to check Midtrans transaction status.";
    return apiError(message, "MIDTRANS_STATUS_FAILED", 500);
  }
}
