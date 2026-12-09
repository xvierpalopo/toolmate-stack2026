import { apiError, createSupabaseAdmin, isValidUuid } from "@/lib/supabase";
import { getMidtransTransactionStatus } from "@/lib/midtrans";
import { syncMidtransTransactionUpdate } from "@/lib/escrowSync";
import {
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import type { Booking, EscrowStage, EscrowTransaction } from "@/types/database";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const orderId = url.searchParams.get("orderId")?.trim() || "";
    const bookingIdRaw = url.searchParams.get("bookingId")?.trim() || "";
    const bookingId = isValidUuid(bookingIdRaw) ? bookingIdRaw : null;
    const stageRaw = url.searchParams.get("stage")?.trim() || "";
    const stage: EscrowStage | null =
      stageRaw === "INSPECTION_FEE" || stageRaw === "REPAIR_BALANCE"
        ? stageRaw
        : null;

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

    const findEscrowTx = async (): Promise<{
      tx: EscrowTransaction | null;
      error: { message?: string } | null;
    }> => {
      const { data: byOrder, error: byOrderErr } = await admin
        .from("escrow_transactions")
        .select("*")
        .eq("gateway_order_id", orderId)
        .maybeSingle();

      if (byOrderErr) {
        return { tx: null, error: byOrderErr };
      }
      if (byOrder) {
        return { tx: byOrder as EscrowTransaction, error: null };
      }
      if (bookingId && stage) {
        const { data: byBookingStage, error: fallbackErr } = await admin
          .from("escrow_transactions")
          .select("*")
          .eq("booking_id", bookingId)
          .eq("stage", stage)
          .maybeSingle();

        if (fallbackErr) {
          return { tx: null, error: fallbackErr };
        }
        if (byBookingStage) {
          return { tx: byBookingStage as EscrowTransaction, error: null };
        }
      }
      return { tx: null, error: null };
    };

    const { tx: existingTx, error: existingTxErr } = await findEscrowTx();

    if (auth.user) {
      if (existingTxErr) {
        return apiError(
          "Failed to verify transaction ownership.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!existingTx) {
        return apiError(
          "Escrow transaction not found for orderId.",
          "ORDER_NOT_FOUND",
          404
        );
      }

      const { data: ownedBooking, error: ownedBookingErr } = await admin
        .from("bookings")
        .select("id, request_id, technician_id")
        .eq("id", existingTx.booking_id)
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

    // Idempotent fast-path: ONLY when this order is already HELD_IN_ESCROW or PAID_OUT in DB,
    // return current state immediately without re-polling Midtrans or duplicating webhook_event_log rows.
    if (
      existingTx &&
      (existingTx.status === "HELD_IN_ESCROW" ||
        existingTx.status === "PAID_OUT")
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
        bookingId,
        stage,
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
    const fallbackLookup = await findEscrowTx();
    const escrow = fallbackLookup.tx;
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
