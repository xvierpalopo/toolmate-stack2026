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
  assertAnonymousBookingPilotScope,
  assertAnonymousRequestPilotScope,
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import {
  ONLINE_CONSULT_FEE_IDR,
  computeStage1InspectionAmount,
} from "@/lib/consultSafety";
import {
  ONLINE_CONSULT_ORDER_PREFIX,
  countAvailableOnlineConsultants,
  extractOnlineConsult,
  isTriageHighRisk,
  mergeOnlineConsultIntoTriage,
  reserveConsultCredit,
} from "@/lib/consultDefaults";
import type {
  Booking,
  EscrowAuditEvent,
  EscrowStage,
  EscrowTransaction,
  ServiceRequest,
  TradeCategory,
} from "@/types/database";

type ChargeStage = EscrowStage | "ONLINE_CONSULT";

const VALID_STAGES: readonly ChargeStage[] = [
  "INSPECTION_FEE",
  "REPAIR_BALANCE",
  "ONLINE_CONSULT",
];

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const stageRaw = typeof body.stage === "string" ? body.stage.trim() : "";
    if (!(VALID_STAGES as readonly string[]).includes(stageRaw)) {
      return apiError(
        "Invalid stage. Expected 'INSPECTION_FEE', 'REPAIR_BALANCE', or 'ONLINE_CONSULT'.",
        "INVALID_STAGE",
        400
      );
    }
    const stage = stageRaw as ChargeStage;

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

    // Online Tech Consultant (Rp 15,000 server-locked)
    if (stage === "ONLINE_CONSULT") {
      const rawRequestId =
        typeof body.requestId === "string"
          ? body.requestId.trim()
          : typeof body.request_id === "string"
            ? body.request_id.trim()
            : "";
      if (!isValidUuid(rawRequestId)) {
        return apiError(
          "requestId must be a valid UUID.",
          "INVALID_REQUEST_ID",
          400
        );
      }

      const { data: reqRow, error: reqErr } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", rawRequestId)
        .maybeSingle();

      if (reqErr) {
        return apiError("Failed to load service request.", "DB_QUERY_FAILED", 500);
      }
      if (!reqRow) {
        return apiError(
          "Service request not found.",
          "SERVICE_REQUEST_NOT_FOUND",
          404
        );
      }

      const serviceReq = reqRow as ServiceRequest;
      if (authUser) {
        if (serviceReq.homeowner_id !== authUser.id) {
          return apiError(
            "You do not have permission to pay for this consultation.",
            "FORBIDDEN",
            403
          );
        }
      } else {
        const anonBlocked = assertAnonymousRequestPilotScope(serviceReq);
        if (anonBlocked) return anonBlocked;
      }

      if (isTriageHighRisk(serviceReq.ai_triage_json)) {
        return apiError(
          "Online Tech Consultant is locked for high-risk safety issues. Please book an On-Site Verified Pro.",
          "CONSULT_BLOCKED_HIGH_RISK",
          403
        );
      }

      const existingConsult = extractOnlineConsult(serviceReq.ai_triage_json);
      if (existingConsult?.payment_status === "PAID") {
        return apiError(
          "This Online Tech Consultant session has already been paid.",
          "CONSULT_ALREADY_PAID",
          409
        );
      }

      const rawTrade =
        existingConsult?.trade_category ??
        serviceReq.ai_triage_json?.trade_category ??
        "ac";
      const tradeCategory: TradeCategory =
        rawTrade === "plumbing" || rawTrade === "electrical" ? rawTrade : "ac";

      const availableCount = await countAvailableOnlineConsultants(
        admin,
        tradeCategory
      );
      if (availableCount === 0) {
        return apiError(
          "No specialists are taking online consults right now. Please book an On-Site Verified Pro (Rp 35,000).",
          "NO_CONSULTANT_AVAILABLE",
          409
        );
      }

      const randomSuffix = randomBytes(2).toString("hex");
      const orderId = `${ONLINE_CONSULT_ORDER_PREFIX}${serviceReq.id.slice(0, 8)}-${Date.now()}-${randomSuffix}`;
      const charge = await createMidtransCharge({
        orderId,
        grossAmount: ONLINE_CONSULT_FEE_IDR,
        method,
        bank,
        customerName: "ToolMate Homeowner",
        itemName: "ToolMate Online Tech Consultant",
      });

      const nowIso = new Date().toISOString();
      const mergedTriage = mergeOnlineConsultIntoTriage(
        serviceReq.ai_triage_json,
        {
          status: "PENDING_PAYMENT",
          amount: 15000,
          trade_category: tradeCategory,
          order_id: charge.orderId,
          payment_status: "PENDING",
          updated_at: nowIso,
        },
        tradeCategory
      );

      const { error: updateErr } = await admin
        .from("service_requests")
        .update({ ai_triage_json: mergedTriage })
        .eq("id", serviceReq.id);

      if (updateErr) {
        return apiError(
          "Failed to save consultation payment record.",
          "CONSULT_CHARGE_SAVE_FAILED",
          500
        );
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
            amount: ONLINE_CONSULT_FEE_IDR,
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
    }

    if (!isValidUuid(body.bookingId)) {
      return apiError(
        "bookingId must be a valid UUID.",
        "INVALID_BOOKING_ID",
        400
      );
    }
    const bookingId = body.bookingId.trim();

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
    } else {
      const anonBlocked = await assertAnonymousBookingPilotScope(
        admin,
        booking
      );
      if (anonBlocked) return anonBlocked;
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

    if (
      existing &&
      (existing.status === "DISPUTED" || existing.status === "REFUNDED")
    ) {
      return apiError(
        "This payment cannot be recreated while it is disputed or refunded.",
        "ESCROW_LOCKED",
        409
      );
    }

    // Always compute authoritative amount on the server; ignore any client-supplied amount.
    let authoritativeAmount: number;
    let appliedConsultCredit = 0;
    if (stage === "INSPECTION_FEE") {
      if (booking.status !== "WAITING_TECH") {
        return apiError(
          `Cannot charge inspection fee for booking in status '${booking.status}'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      // Server-authoritative credit reservation: only 1 active booking per request_id may claim -Rp 15,000
      const creditReserved = await reserveConsultCredit(
        admin,
        booking.request_id,
        booking.id
      );
      const safeConsultCredit = creditReserved ? ONLINE_CONSULT_FEE_IDR : 0;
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

    let nextLog = appendAuditLog(existing?.webhook_event_log, auditEvent);
    if (
      existing?.gateway_order_id &&
      !nextLog.some((ev) => ev.gateway_order_id === existing.gateway_order_id)
    ) {
      nextLog = appendAuditLog(nextLog, {
        event: "midtrans_order_superseded",
        actor_role: "homeowner",
        timestamp: nowIso,
        amount: existing.amount,
        stage,
        gateway_order_id: existing.gateway_order_id,
        gateway_transaction_id: existing.gateway_transaction_id ?? null,
      });
    }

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
