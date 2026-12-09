import { randomBytes } from "node:crypto";
import {
  INSPECTION_FEE_IDR,
  apiError,
  createSupabaseAdmin,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  VALID_MIDTRANS_BANKS,
  VALID_MIDTRANS_METHODS,
  createMidtransCharge,
  type MidtransPaymentMethod,
  type MidtransVaBank,
} from "@/lib/midtrans";
import { appendAuditLog, isMissingColumnError } from "@/lib/escrowSync";
import {
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import {
  ONLINE_CONSULT_FEE_IDR,
  canUseOnlineConsult,
  computeStage1InspectionAmount,
} from "@/lib/consultSafety";
import type {
  Booking,
  EscrowAuditEvent,
  EscrowStage,
  EscrowTransaction,
  ServiceRequest,
} from "@/types/database";

const VALID_STAGES: readonly EscrowStage[] = [
  "INSPECTION_FEE",
  "REPAIR_BALANCE",
];

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    if (!isValidUuid(body.bookingId)) {
      return apiError(
        "bookingId must be a valid UUID.",
        "INVALID_BOOKING_ID",
        400
      );
    }
    const bookingId = body.bookingId.trim();

    const stageRaw = typeof body.stage === "string" ? body.stage.trim() : "";
    if (!(VALID_STAGES as readonly string[]).includes(stageRaw)) {
      return apiError(
        "Invalid stage. Expected 'INSPECTION_FEE' or 'REPAIR_BALANCE'.",
        "INVALID_STAGE",
        400
      );
    }
    const stage = stageRaw as EscrowStage;

    const methodRaw =
      typeof body.method === "string" ? body.method.trim().toUpperCase() : "";
    if (!(VALID_MIDTRANS_METHODS as readonly string[]).includes(methodRaw)) {
      return apiError(
        "Invalid method. Expected 'QRIS' or 'VA'.",
        "INVALID_PAYMENT_METHOD",
        400
      );
    }
    const method = methodRaw as MidtransPaymentMethod;

    let bank: MidtransVaBank | undefined;
    if (method === "VA") {
      const bankRaw =
        typeof body.bank === "string" && body.bank.trim()
          ? body.bank.trim().toUpperCase()
          : "BCA";
      if (!(VALID_MIDTRANS_BANKS as readonly string[]).includes(bankRaw)) {
        return apiError(
          "Invalid bank. Expected one of: BCA, MANDIRI, BNI, BRI.",
          "INVALID_BANK",
          400
        );
      }
      bank = bankRaw as MidtransVaBank;
    }

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    const [{ data: bookingRow, error: bookingErr }, { data: existingTx }] =
      await Promise.all([
        admin.from("bookings").select("*").eq("id", bookingId).maybeSingle(),
        admin
          .from("escrow_transactions")
          .select("*")
          .eq("booking_id", bookingId)
          .eq("stage", stage)
          .maybeSingle(),
      ]);

    if (bookingErr) {
      return apiError("Failed to load booking.", "DB_QUERY_FAILED", 500);
    }
    if (!bookingRow) {
      return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
    }

    const booking = bookingRow as Booking;
    if (authUser) {
      const forbidden = await assertBookingParticipant(
        admin,
        booking,
        authUser.id,
        "homeowner"
      );
      if (forbidden) return forbidden;
    }
    const existing = (existingTx as EscrowTransaction | null) ?? null;

    if (
      existing &&
      (existing.status === "HELD_IN_ESCROW" || existing.status === "PAID_OUT")
    ) {
      return apiError(
        `Escrow stage '${stage}' has already been paid for this booking.`,
        "STAGE_ALREADY_PAID",
        409
      );
    }

    // Always compute authoritative amount on the server; ignore any client-supplied amount.
    let authoritativeAmount: number;
    let appliedConsultCredit = 0;
    if (stage === "INSPECTION_FEE") {
      if (
        booking.status === "COMPLETED" ||
        booking.status === "HANDOVER_COMPLETED" ||
        booking.status === "CANCELLED" ||
        booking.status === "DISPUTED"
      ) {
        return apiError(
          `Cannot charge inspection fee for booking in status '${booking.status}'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const { data: reqRow } = await admin
        .from("service_requests")
        .select("ai_triage_json")
        .eq("id", booking.request_id)
        .maybeSingle();
      const aiTriage = (
        (reqRow as Pick<ServiceRequest, "ai_triage_json"> | null)
          ?.ai_triage_json ?? null
      );
      const requestedCredit = Number(
        booking.consult_credit_idr ??
          aiTriage?.consult_credit_idr ??
          body.consultCredit ??
          0
      );
      const safeConsultCredit =
        requestedCredit === ONLINE_CONSULT_FEE_IDR &&
        canUseOnlineConsult(aiTriage).allowed
          ? ONLINE_CONSULT_FEE_IDR
          : 0;
      const pricing = computeStage1InspectionAmount(safeConsultCredit);
      appliedConsultCredit = pricing.consultCredit;
      authoritativeAmount = pricing.payableAmount;
    } else {
      if (booking.status !== "QUOTE_SENT") {
        return apiError(
          `Cannot charge repair balance from booking status '${booking.status}'. Expected 'QUOTE_SENT'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }
      const computedRemaining =
        typeof booking.remaining_amount === "number" &&
        Number.isFinite(booking.remaining_amount)
          ? booking.remaining_amount
          : Math.max(0, Number(booking.total_quote ?? 0) - INSPECTION_FEE_IDR);

      if (computedRemaining <= 0) {
        return apiError(
          "Booking has no positive remaining repair balance to charge.",
          "INVALID_REPAIR_BALANCE",
          400
        );
      }
      authoritativeAmount = Math.round(computedRemaining);
    }

    const stageShort = stage === "INSPECTION_FEE" ? "INSP" : "REPR";
    let randomSuffix = randomBytes(3).toString("hex");
    let orderId = `TM-${stageShort}-${booking.id.slice(0, 8)}-${Date.now()}-${randomSuffix}`;
    while (existing?.gateway_order_id === orderId) {
      randomSuffix = randomBytes(3).toString("hex");
      orderId = `TM-${stageShort}-${booking.id.slice(0, 8)}-${Date.now()}-${randomSuffix}`;
    }
    const itemName =
      stage === "INSPECTION_FEE"
        ? "ToolMate Inspection Escrow"
        : "ToolMate Repair Balance Escrow";

    const charge = await createMidtransCharge({
      orderId,
      grossAmount: authoritativeAmount,
      method,
      bank,
      customerName: "ToolMate Homeowner",
      itemName,
    });

    const nowIso = new Date().toISOString();
    const paymentMethodCode =
      method === "QRIS" ? "MIDTRANS_QRIS" : `MIDTRANS_VA_${bank ?? "BCA"}`;
    const gatewayProvider =
      charge.mode === "midtrans_sandbox"
        ? "MIDTRANS_SANDBOX"
        : "LOCAL_FALLBACK";

    const existingStatusUpper = existing
      ? String(existing.status).toUpperCase()
      : "";
    const isRecharge =
      existingStatusUpper === "EXPIRED" ||
      existingStatusUpper === "FAILED" ||
      existingStatusUpper === "CANCELLED";

    const noteParts: string[] = [];
    if (isRecharge) {
      noteParts.push(`recharged_from:${existingStatusUpper}`);
    }
    if (appliedConsultCredit === ONLINE_CONSULT_FEE_IDR) {
      noteParts.push(`consult_credit_applied:${ONLINE_CONSULT_FEE_IDR}`);
    }
    if (charge.reason) {
      noteParts.push(charge.reason);
    }

    const auditEvent: EscrowAuditEvent = {
      event: isRecharge ? "midtrans_recharge_created" : "midtrans_charge_created",
      actor_role: "homeowner",
      timestamp: nowIso,
      amount: authoritativeAmount,
      stage,
      gateway_order_id: charge.orderId,
      gateway_transaction_id: charge.transactionId,
      transaction_status: "pending",
      ...(noteParts.length > 0 ? { note: noteParts.join(" | ") } : {}),
    };

    const nextLog = appendAuditLog(existing?.webhook_event_log, auditEvent);

    const v3Fields = {
      gateway_provider: gatewayProvider,
      gateway_order_id: charge.orderId,
      gateway_transaction_id: charge.transactionId,
      actor_role: "homeowner",
      webhook_event_log: nextLog,
    };

    if (existing) {
      let { error: updateErr } = await admin
        .from("escrow_transactions")
        .update({
          amount: authoritativeAmount,
          status: "PENDING",
          payment_method: paymentMethodCode,
          ...v3Fields,
          updated_at: nowIso,
        })
        .eq("id", existing.id);

      if (isMissingColumnError(updateErr)) {
        const retry = await admin
          .from("escrow_transactions")
          .update({
            amount: authoritativeAmount,
            status: "PENDING",
            payment_method: paymentMethodCode,
            updated_at: nowIso,
          })
          .eq("id", existing.id);
        updateErr = retry.error;
      }

      if (updateErr) {
        return apiError(
          updateErr.message || "Failed to update escrow charge record.",
          "ESCROW_UPDATE_FAILED",
          500
        );
      }
    } else {
      let { error: insertErr } = await admin
        .from("escrow_transactions")
        .insert({
          booking_id: booking.id,
          stage,
          amount: authoritativeAmount,
          status: "PENDING",
          payment_method: paymentMethodCode,
          ...v3Fields,
          updated_at: nowIso,
        });

      if (isMissingColumnError(insertErr)) {
        const retry = await admin.from("escrow_transactions").insert({
          booking_id: booking.id,
          stage,
          amount: authoritativeAmount,
          status: "PENDING",
          payment_method: paymentMethodCode,
          updated_at: nowIso,
        });
        insertErr = retry.error;
      }

      if (insertErr) {
        return apiError(
          insertErr.message || "Failed to persist escrow charge record.",
          "ESCROW_INSERT_FAILED",
          500
        );
      }
    }

    return Response.json(
      {
        ok: true,
        mode: charge.mode,
        ...(charge.reason ? { reason: charge.reason } : {}),
        payment: {
          orderId: charge.orderId,
          transactionId: charge.transactionId,
          method: charge.method,
          bank: charge.bank,
          amount: charge.amount,
          qrUrl: charge.qrUrl,
          qrString: charge.qrString,
          vaNumber: charge.vaNumber,
          billerCode: charge.billerCode,
          billKey: charge.billKey,
          expiryTime: charge.expiryTime,
          simulatorUrl: charge.simulatorUrl,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to initiate Midtrans payment charge.";
    return apiError(message, "MIDTRANS_CHARGE_FAILED", 500);
  }
}
