import { apiError, apiOk, createSupabaseAdmin, parseJsonBody } from "@/lib/supabase";
import { verifyMidtransSignature } from "@/lib/midtrans";
import { syncMidtransTransactionUpdate } from "@/lib/escrowSync";
import {
  isOnlineConsultOrderId,
  markConsultCreditRedeemed,
  syncOnlineConsultMidtransStatus,
} from "@/lib/consultDefaults";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON webhook payload.", "INVALID_JSON", 400);
    }

    const orderId = typeof body.order_id === "string" ? body.order_id.trim() : "";
    const statusCode =
      typeof body.status_code === "string" ? body.status_code.trim() : "";
    const grossAmount =
      typeof body.gross_amount === "string" ? body.gross_amount.trim() : "";
    const signatureKey =
      typeof body.signature_key === "string" ? body.signature_key.trim() : "";
    const transactionStatus =
      typeof body.transaction_status === "string"
        ? body.transaction_status.trim()
        : "";
    const fraudStatus =
      typeof body.fraud_status === "string" ? body.fraud_status.trim() : undefined;
    const transactionId =
      typeof body.transaction_id === "string"
        ? body.transaction_id.trim()
        : null;
    const paymentType =
      typeof body.payment_type === "string" ? body.payment_type.trim() : undefined;

    const isValidSignature = verifyMidtransSignature({
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossAmount,
      signature_key: signatureKey,
    });

    if (!isValidSignature) {
      return apiError(
        "Invalid Midtrans webhook signature.",
        "INVALID_SIGNATURE",
        403
      );
    }

    if (!transactionStatus) {
      return apiError(
        "Missing transaction_status in webhook payload.",
        "MISSING_TRANSACTION_STATUS",
        400
      );
    }

    const admin = createSupabaseAdmin();

    if (isOnlineConsultOrderId(orderId)) {
      const consultSync = await syncOnlineConsultMidtransStatus(admin, {
        orderId,
        transactionStatus,
        fraudStatus,
        source: "midtrans_webhook",
      });

      if (!consultSync.found) {
        console.warn(
          `[midtrans-webhook] Ignoring unknown consult order_id=${orderId} status=${transactionStatus}`
        );
        return Response.json(
          { ok: true, ignored: true, reason: "order_not_found" },
          { status: 200 }
        );
      }

      return apiOk(
        {
          order_id: orderId,
          transaction_status: transactionStatus,
          settled: consultSync.settled,
          failed_or_expired: consultSync.failedOrExpired,
          online_consult: consultSync.consult ?? null,
        },
        200
      );
    }

    const syncResult = await syncMidtransTransactionUpdate(admin, {
      orderId,
      transactionId,
      transactionStatus,
      fraudStatus,
      statusCode,
      grossAmount,
      paymentType,
      source: "midtrans_webhook",
    });

    if (!syncResult.found) {
      console.warn(
        `[midtrans-webhook] Ignoring unknown order_id=${orderId} status=${transactionStatus}`
      );
      return Response.json(
        { ok: true, ignored: true, reason: "order_not_found" },
        { status: 200 }
      );
    }

    if (
      syncResult.settled &&
      syncResult.escrow?.stage === "INSPECTION_FEE" &&
      syncResult.booking?.request_id
    ) {
      await markConsultCreditRedeemed(
        admin,
        syncResult.booking.request_id,
        syncResult.booking.id
      );
    }

    return apiOk(
      {
        order_id: orderId,
        transaction_status: transactionStatus,
        settled: syncResult.settled,
        failed_or_expired: syncResult.failedOrExpired,
        refunded: syncResult.refunded,
        escrow: syncResult.escrow ?? null,
        booking: syncResult.booking ?? null,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process Midtrans webhook.";
    return apiError(message, "WEBHOOK_PROCESS_FAILED", 500);
  }
}
