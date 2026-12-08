import { apiError, createSupabaseAdmin } from "@/lib/supabase";
import { getMidtransTransactionStatus } from "@/lib/midtrans";
import { syncMidtransTransactionUpdate } from "@/lib/escrowSync";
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
