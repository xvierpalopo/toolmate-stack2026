import {
  INSPECTION_FEE_IDR,
  apiError,
  apiOk,
  createSupabaseAdmin,
  isPgUniqueViolation,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  appendAuditLog,
  isMissingColumnError,
  normalizeAuditLog,
} from "@/lib/escrowSync";
import {
  isRepairBalancePaid,
  validateReviewSubmission,
} from "@/lib/completionProof";
import {
  assertAnonymousBookingPilotScope,
  assertBookingParticipant,
  assertDemoOnlyPilotBookingAction,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import {
  ONLINE_CONSULT_FEE_IDR,
  computeStage1InspectionAmount,
} from "@/lib/consultSafety";
import { isConsultCreditEligible } from "@/lib/consultDefaults";
import { computeTechnicianReviewSummary } from "@/lib/technicianReviews";
import { hasRealHandoverReport } from "@/lib/bookingRoutes";
import type {
  Booking,
  DiagnosticHandoverReport,
  DisputeOrigin,
  DynamicCustomerReview,
  EscrowAuditEvent,
  EscrowTransaction,
  IssueReportRecord,
  QuoteLineItem,
  ServiceRequest,
} from "@/types/database";

type EscrowAction =
  | "pay_inspection"
  | "submit_quote"
  | "approve_quote"
  | "decline_quote"
  | "submit_handover_report"
  | "confirm_handover"
  | "confirm_complete"
  | "submit_review"
  | "report_issue"
  | "withdraw_dispute"
  | "accept_refund"
  | "escalate_cs"
  | "cancel_refund"
  | "submit_dispute_clarification";

const VALID_ESCROW_ACTIONS: readonly EscrowAction[] = [
  "pay_inspection",
  "submit_quote",
  "approve_quote",
  "decline_quote",
  "submit_handover_report",
  "confirm_handover",
  "confirm_complete",
  "submit_review",
  "report_issue",
  "withdraw_dispute",
  "accept_refund",
  "escalate_cs",
  "cancel_refund",
  "submit_dispute_clarification",
];

const MAX_QUOTE_ITEMS = 30;
const MAX_QUOTE_LABEL_LENGTH = 120;
const MAX_QUOTE_ITEM_AMOUNT_IDR = 50_000_000;
const MAX_QUOTE_TOTAL_AMOUNT_IDR = 100_000_000;

function sanitizeQuoteItems(rawItems: unknown): QuoteLineItem[] | null {
  if (
    !Array.isArray(rawItems) ||
    rawItems.length === 0 ||
    rawItems.length > MAX_QUOTE_ITEMS
  ) {
    return null;
  }

  const cleaned: QuoteLineItem[] = [];
  let runningTotal = 0;
  for (let i = 0; i < rawItems.length; i += 1) {
    const item = rawItems[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return null;
    }

    const record = item as Record<string, unknown>;
    const label = typeof record.label === "string" ? record.label.trim() : "";
    const rawAmount = Number(record.amount);

    if (
      !label ||
      label.length > MAX_QUOTE_LABEL_LENGTH ||
      !Number.isFinite(rawAmount)
    ) {
      return null;
    }

    const roundedAmount = Math.round(rawAmount);
    if (roundedAmount <= 0 || roundedAmount > MAX_QUOTE_ITEM_AMOUNT_IDR) {
      return null;
    }

    runningTotal += roundedAmount;
    if (runningTotal > MAX_QUOTE_TOTAL_AMOUNT_IDR) {
      return null;
    }

    const section =
      record.section === "parts" || record.section === "labor"
        ? record.section
        : undefined;

    cleaned.push({
      ...(typeof record.id === "string" && record.id.trim()
        ? { id: record.id.trim() }
        : { id: `item-${i + 1}` }),
      ...(section ? { section } : {}),
      label,
      amount: roundedAmount,
    });
  }

  return cleaned;
}

function normalizeRecommendedParts(raw: unknown): string {
  if (typeof raw === "string") {
    return raw.trim();
  }
  if (Array.isArray(raw)) {
    const parts = raw
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter(Boolean);
    return parts.join(", ");
  }
  return "";
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    if (!isValidUuid(body.booking_id)) {
      return apiError(
        "booking_id must be a valid UUID.",
        "INVALID_BOOKING_ID",
        400
      );
    }
    const bookingId = body.booking_id.trim();

    const action = typeof body.action === "string" ? body.action.trim() : "";
    if (!(VALID_ESCROW_ACTIONS as readonly string[]).includes(action)) {
      return apiError(
        `Invalid action. Expected one of: ${VALID_ESCROW_ACTIONS.join(", ")}.`,
        "INVALID_ACTION",
        400
      );
    }
    const typedAction = action as EscrowAction;

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    const [{ data: bookingRow, error: bookingErr }, { data: txRows, error: txErr }] =
      await Promise.all([
        admin.from("bookings").select("*").eq("id", bookingId).maybeSingle(),
        admin
          .from("escrow_transactions")
          .select("*")
          .eq("booking_id", bookingId)
          .order("updated_at", { ascending: false }),
      ]);

    if (bookingErr || txErr) {
      return apiError(
        "Failed to load booking or escrow transactions.",
        "DB_QUERY_FAILED",
        500
      );
    }

    if (!bookingRow) {
      return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
    }

    const booking = bookingRow as Booking;
    if (authUser) {
      const requiredRole =
        typedAction === "submit_quote" ||
        typedAction === "submit_handover_report" ||
        typedAction === "accept_refund" ||
        typedAction === "escalate_cs" ||
        typedAction === "submit_dispute_clarification"
          ? "technician"
          : "homeowner";
      const forbidden = await assertBookingParticipant(
        admin,
        booking,
        authUser.id,
        requiredRole
      );
      if (forbidden) return forbidden;
    } else {
      const anonBlocked = await assertAnonymousBookingPilotScope(
        admin,
        booking
      );
      if (anonBlocked) return anonBlocked;
    }
    const transactions = (txRows ?? []) as EscrowTransaction[];
    const nowIso = new Date().toISOString();

    if (typedAction === "pay_inspection") {
      const demoOnlyBlocked = await assertDemoOnlyPilotBookingAction(
        admin,
        authUser,
        booking
      );
      if (demoOnlyBlocked) return demoOnlyBlocked;

      if (
        booking.status === "COMPLETED" ||
        booking.status === "HANDOVER_REVIEW" ||
        booking.status === "HANDOVER_COMPLETED" ||
        booking.status === "CANCELLED" ||
        booking.status === "REFUNDED" ||
        booking.status === "DISPUTED" ||
        booking.status === "UNDER_CS_REVIEW"
      ) {
        return apiError(
          `Cannot pay inspection fee for booking in status '${booking.status}'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const existingInspection = transactions.find(
        (tx) => tx.stage === "INSPECTION_FEE"
      );
      if (
        existingInspection &&
        (existingInspection.status === "HELD_IN_ESCROW" ||
          existingInspection.status === "PAID_OUT")
      ) {
        return apiError(
          "Inspection fee has already been paid for this booking.",
          "INSPECTION_ALREADY_PAID",
          409
        );
      }

      const paymentMethod =
        typeof body.payment_method === "string" && body.payment_method.trim()
          ? body.payment_method.trim()
          : "SANDBOX_QRIS";

      const { data: reqRow } = await admin
        .from("service_requests")
        .select("ai_triage_json")
        .eq("id", booking.request_id)
        .maybeSingle();
      const aiTriage = (
        (reqRow as Pick<ServiceRequest, "ai_triage_json"> | null)
          ?.ai_triage_json ?? null
      );
      const safeConsultCredit = isConsultCreditEligible(aiTriage, booking.id)
        ? ONLINE_CONSULT_FEE_IDR
        : 0;
      const stage1Pricing = computeStage1InspectionAmount(safeConsultCredit);
      const inspectionAmount = stage1Pricing.payableAmount;

      const auditEntry: EscrowAuditEvent = {
        event: "pay_inspection",
        actor_role: "homeowner",
        timestamp: nowIso,
        amount: inspectionAmount,
        stage: "INSPECTION_FEE",
        ...(stage1Pricing.consultCredit === ONLINE_CONSULT_FEE_IDR
          ? { note: `consult_credit_applied:${ONLINE_CONSULT_FEE_IDR}` }
          : {}),
      };

      let createdTx: EscrowTransaction | null = null;
      let insertErr: { code?: string; message?: string } | null = null;

      if (existingInspection) {
        const nextLog = appendAuditLog(
          existingInspection.webhook_event_log,
          auditEntry
        );
        let res = await admin
          .from("escrow_transactions")
          .update({
            amount: inspectionAmount,
            status: "HELD_IN_ESCROW",
            payment_method: paymentMethod,
            actor_role: "homeowner",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", existingInspection.id)
          .select("*")
          .single();
        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .update({
              amount: inspectionAmount,
              status: "HELD_IN_ESCROW",
              payment_method: paymentMethod,
              updated_at: nowIso,
            })
            .eq("id", existingInspection.id)
            .select("*")
            .single();
        }
        createdTx = res.data as EscrowTransaction | null;
        insertErr = res.error;
      } else {
        let res = await admin
          .from("escrow_transactions")
          .insert({
            booking_id: booking.id,
            stage: "INSPECTION_FEE",
            amount: inspectionAmount,
            status: "HELD_IN_ESCROW",
            payment_method: paymentMethod,
            actor_role: "homeowner",
            webhook_event_log: [auditEntry],
            updated_at: nowIso,
          })
          .select("*")
          .single();
        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .insert({
              booking_id: booking.id,
              stage: "INSPECTION_FEE",
              amount: inspectionAmount,
              status: "HELD_IN_ESCROW",
              payment_method: paymentMethod,
              updated_at: nowIso,
            })
            .select("*")
            .single();
        }
        createdTx = res.data as EscrowTransaction | null;
        insertErr = res.error;
      }

      if (insertErr) {
        if (isPgUniqueViolation(insertErr)) {
          return apiError(
            "Inspection fee has already been paid for this booking.",
            "INSPECTION_ALREADY_PAID",
            409
          );
        }
        return apiError(
          insertErr.message || "Failed to record inspection escrow payment.",
          "ESCROW_INSERT_FAILED",
          400
        );
      }

      return apiOk(
        {
          transaction: createdTx as EscrowTransaction,
          booking,
        },
        201
      );
    }

    if (typedAction === "submit_quote") {
      if (booking.status !== "ACCEPTED") {
        return apiError(
          `Cannot submit quote from booking status '${booking.status}'. Expected 'ACCEPTED'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const sanitizedItems = sanitizeQuoteItems(body.items);
      if (!sanitizedItems) {
        return apiError(
          "Quote items must be a non-empty array where every item has a non-empty label and a positive amount (> 0).",
          "INVALID_QUOTE_ITEMS",
          400
        );
      }

      // Always recalculate totals on the server; ignore client-computed totals.
      const totalQuote = sanitizedItems.reduce(
        (sum, item) => sum + item.amount,
        0
      );
      const remainingAmount = Math.max(0, totalQuote - INSPECTION_FEE_IDR);

      const { data: updatedBooking, error: updateErr } = await admin
        .from("bookings")
        .update({
          quote_items: sanitizedItems,
          total_quote: totalQuote,
          remaining_amount: remainingAmount,
          status: "QUOTE_SENT",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "ACCEPTED")
        .select("*")
        .single();

      if (updateErr || !updatedBooking) {
        return apiError(
          "Booking status changed concurrently; unable to submit quote.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const inspectionTxForAudit = transactions.find(
        (tx) => tx.stage === "INSPECTION_FEE"
      );
      if (inspectionTxForAudit) {
        const nextLog = appendAuditLog(
          inspectionTxForAudit.webhook_event_log,
          {
            event: "submit_quote",
            actor_role: "technician",
            timestamp: nowIso,
            amount: totalQuote,
            stage: "INSPECTION_FEE",
          }
        );
        await admin
          .from("escrow_transactions")
          .update({
            actor_role: "technician",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", inspectionTxForAudit.id);
      }

      return apiOk(
        {
          booking: updatedBooking as Booking,
          total_quote: totalQuote,
          inspection_fee_deducted: INSPECTION_FEE_IDR,
          remaining_amount: remainingAmount,
        },
        200
      );
    }

    if (typedAction === "approve_quote") {
      const demoOnlyBlocked = await assertDemoOnlyPilotBookingAction(
        admin,
        authUser,
        booking
      );
      if (demoOnlyBlocked) return demoOnlyBlocked;

      if (booking.status !== "QUOTE_SENT") {
        return apiError(
          `Cannot approve quote from booking status '${booking.status}'. Expected 'QUOTE_SENT'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const inspectionTx = transactions.find(
        (tx) => tx.stage === "INSPECTION_FEE"
      );
      if (!inspectionTx || inspectionTx.status !== "HELD_IN_ESCROW") {
        return apiError(
          "Inspection fee (Rp 35,000) must be held in escrow before approving the repair quote.",
          "INSPECTION_FEE_NOT_HELD",
          409
        );
      }

      const existingRepairTx = transactions.find(
        (tx) => tx.stage === "REPAIR_BALANCE"
      );
      if (
        existingRepairTx &&
        (existingRepairTx.status === "HELD_IN_ESCROW" ||
          existingRepairTx.status === "PAID_OUT")
      ) {
        return apiError(
          "Repair balance has already been paid into escrow.",
          "REPAIR_BALANCE_ALREADY_PAID",
          409
        );
      }

      const totalQuote = Number(booking.total_quote ?? 0);
      const remainingAmount = Math.max(0, totalQuote - INSPECTION_FEE_IDR);
      const paymentMethod =
        typeof body.payment_method === "string" && body.payment_method.trim()
          ? body.payment_method.trim()
          : "SANDBOX_QRIS";

      const auditEntry: EscrowAuditEvent = {
        event: "approve_quote",
        actor_role: "homeowner",
        timestamp: nowIso,
        amount: remainingAmount,
        stage: "REPAIR_BALANCE",
      };

      let createdRepairTx: EscrowTransaction | null = null;
      let repairErr: { code?: string; message?: string } | null = null;

      if (existingRepairTx) {
        const nextLog = appendAuditLog(
          existingRepairTx.webhook_event_log,
          auditEntry
        );
        let res = await admin
          .from("escrow_transactions")
          .update({
            amount: remainingAmount,
            status: "HELD_IN_ESCROW",
            payment_method: paymentMethod,
            actor_role: "homeowner",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", existingRepairTx.id)
          .select("*")
          .single();
        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .update({
              amount: remainingAmount,
              status: "HELD_IN_ESCROW",
              payment_method: paymentMethod,
              updated_at: nowIso,
            })
            .eq("id", existingRepairTx.id)
            .select("*")
            .single();
        }
        createdRepairTx = res.data as EscrowTransaction | null;
        repairErr = res.error;
      } else {
        let res = await admin
          .from("escrow_transactions")
          .insert({
            booking_id: booking.id,
            stage: "REPAIR_BALANCE",
            amount: remainingAmount,
            status: "HELD_IN_ESCROW",
            payment_method: paymentMethod,
            actor_role: "homeowner",
            webhook_event_log: [auditEntry],
            updated_at: nowIso,
          })
          .select("*")
          .single();
        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .insert({
              booking_id: booking.id,
              stage: "REPAIR_BALANCE",
              amount: remainingAmount,
              status: "HELD_IN_ESCROW",
              payment_method: paymentMethod,
              updated_at: nowIso,
            })
            .select("*")
            .single();
        }
        createdRepairTx = res.data as EscrowTransaction | null;
        repairErr = res.error;
      }

      if (repairErr) {
        if (isPgUniqueViolation(repairErr)) {
          return apiError(
            "Repair balance has already been paid into escrow.",
            "REPAIR_BALANCE_ALREADY_PAID",
            409
          );
        }
        return apiError(
          repairErr.message || "Failed to record repair balance in escrow.",
          "ESCROW_INSERT_FAILED",
          400
        );
      }

      const { data: updatedBooking, error: updateErr } = await admin
        .from("bookings")
        .update({
          status: "IN_PROGRESS",
          remaining_amount: remainingAmount,
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "QUOTE_SENT")
        .select("*")
        .single();

      if (updateErr || !updatedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      return apiOk(
        {
          booking: updatedBooking as Booking,
          transaction: createdRepairTx as EscrowTransaction,
        },
        200
      );
    }

    if (typedAction === "decline_quote") {
      if (booking.status !== "QUOTE_SENT") {
        return apiError(
          `Cannot decline quote from booking status '${booking.status}'. Expected 'QUOTE_SENT'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const { data: updatedBooking, error: updateErr } = await admin
        .from("bookings")
        .update({
          status: "DECLINED_PENDING_REPORT",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "QUOTE_SENT")
        .select("*")
        .single();

      if (updateErr || !updatedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const inspectionTxForDecline = transactions.find(
        (tx) => tx.stage === "INSPECTION_FEE"
      );
      if (inspectionTxForDecline) {
        const nextLog = appendAuditLog(
          inspectionTxForDecline.webhook_event_log,
          {
            event: "decline_quote",
            actor_role: "homeowner",
            timestamp: nowIso,
            amount: inspectionTxForDecline.amount,
            stage: "INSPECTION_FEE",
          }
        );
        await admin
          .from("escrow_transactions")
          .update({
            actor_role: "homeowner",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", inspectionTxForDecline.id);
      }

      return apiOk(
        {
          booking: updatedBooking as Booking,
          inspection_escrow_status: "HELD_IN_ESCROW",
        },
        200
      );
    }

    if (typedAction === "submit_handover_report") {
      if (booking.status !== "DECLINED_PENDING_REPORT") {
        return apiError(
          `Cannot submit diagnostic handover report from status '${booking.status}'. Expected 'DECLINED_PENDING_REPORT'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const photoUrl =
        typeof body.photo_url === "string" ? body.photo_url.trim() : "";
      const rootCause =
        typeof body.root_cause === "string" ? body.root_cause.trim() : "";
      const recommendedParts = normalizeRecommendedParts(
        body.recommended_parts
      );
      const checkedComponents = Array.isArray(body.checked_components)
        ? body.checked_components
            .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
            .filter(Boolean)
        : [];
      const safetyNotes =
        typeof body.safety_notes === "string" ? body.safety_notes.trim() : "";

      const missingReasons: string[] = [];
      if (!photoUrl) missingReasons.push("photo_url is required");
      if (rootCause.length < 10) {
        missingReasons.push("root_cause must be at least 10 characters");
      }
      if (!recommendedParts) {
        missingReasons.push("recommended_parts is required");
      }

      if (missingReasons.length > 0) {
        return apiError(
          `Incomplete diagnostic handover report: ${missingReasons.join("; ")}.`,
          "INCOMPLETE_HANDOVER_REPORT",
          400
        );
      }

      const inspectionTx = transactions.find(
        (tx) => tx.stage === "INSPECTION_FEE"
      );
      if (inspectionTx?.status === "PAID_OUT") {
        return apiError(
          "Inspection fee has already been paid out.",
          "ALREADY_PAID_OUT",
          409
        );
      }
      if (!inspectionTx || inspectionTx.status !== "HELD_IN_ESCROW") {
        return apiError(
          "No held Rp 35,000 inspection fee found in escrow.",
          "INSPECTION_FEE_NOT_HELD",
          409
        );
      }

      const reportPayload: DiagnosticHandoverReport = {
        photo_url: photoUrl,
        root_cause: rootCause,
        recommended_parts: recommendedParts,
        ...(checkedComponents.length > 0
          ? { checked_components: checkedComponents }
          : {}),
        ...(safetyNotes ? { safety_notes: safetyNotes } : {}),
        submitted_at: nowIso,
      };

      const handoverAuditLog = appendAuditLog(
        inspectionTx.webhook_event_log,
        {
          event: "submit_handover_report",
          actor_role: "technician",
          timestamp: nowIso,
          amount: Number(inspectionTx.amount ?? INSPECTION_FEE_IDR),
          stage: "INSPECTION_FEE",
        }
      );

      // Anti-Asal: keep INSPECTION_FEE HELD_IN_ESCROW until homeowner reviews and confirms.
      let txUpdateRes = await admin
        .from("escrow_transactions")
        .update({
          diagnostic_handover_report: reportPayload,
          actor_role: "technician",
          webhook_event_log: handoverAuditLog,
          updated_at: nowIso,
        })
        .eq("id", inspectionTx.id)
        .eq("status", "HELD_IN_ESCROW")
        .select("*")
        .single();

      if (isMissingColumnError(txUpdateRes.error)) {
        txUpdateRes = await admin
          .from("escrow_transactions")
          .update({
            diagnostic_handover_report: reportPayload,
            updated_at: nowIso,
          })
          .eq("id", inspectionTx.id)
          .eq("status", "HELD_IN_ESCROW")
          .select("*")
          .single();
      }

      const { data: updatedTx, error: txUpdateErr } = txUpdateRes;

      if (txUpdateErr || !updatedTx) {
        return apiError(
          "Failed to save diagnostic handover report.",
          "HANDOVER_REPORT_SAVE_FAILED",
          409
        );
      }

      const { data: updatedBooking, error: bookingUpdateErr } = await admin
        .from("bookings")
        .update({
          status: "HANDOVER_REVIEW",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "DECLINED_PENDING_REPORT")
        .select("*")
        .single();

      if (bookingUpdateErr || !updatedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      return apiOk(
        {
          booking: updatedBooking as Booking,
          transaction: updatedTx as EscrowTransaction,
          inspection_escrow_status: "HELD_IN_ESCROW",
        },
        200
      );
    }

    if (typedAction === "confirm_handover") {
      if (booking.status !== "HANDOVER_REVIEW") {
        return apiError(
          `Cannot confirm handover report from status '${booking.status}'. Expected 'HANDOVER_REVIEW'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const inspectionTx = transactions.find(
        (tx) => tx.stage === "INSPECTION_FEE"
      );
      if (inspectionTx?.status === "PAID_OUT") {
        return apiError(
          "Inspection fee has already been paid out.",
          "ALREADY_PAID_OUT",
          409
        );
      }
      if (!inspectionTx || inspectionTx.status !== "HELD_IN_ESCROW") {
        return apiError(
          "No held Rp 35,000 inspection fee found in escrow to release.",
          "INSPECTION_FEE_NOT_HELD",
          409
        );
      }

      const confirmAuditLog = appendAuditLog(inspectionTx.webhook_event_log, {
        event: "confirm_handover",
        actor_role: "homeowner",
        timestamp: nowIso,
        amount: Number(inspectionTx.amount ?? INSPECTION_FEE_IDR),
        stage: "INSPECTION_FEE",
      });

      let txUpdateRes = await admin
        .from("escrow_transactions")
        .update({
          status: "PAID_OUT",
          actor_role: "homeowner",
          webhook_event_log: confirmAuditLog,
          updated_at: nowIso,
        })
        .eq("id", inspectionTx.id)
        .eq("status", "HELD_IN_ESCROW")
        .select("*")
        .single();

      if (isMissingColumnError(txUpdateRes.error)) {
        txUpdateRes = await admin
          .from("escrow_transactions")
          .update({
            status: "PAID_OUT",
            updated_at: nowIso,
          })
          .eq("id", inspectionTx.id)
          .eq("status", "HELD_IN_ESCROW")
          .select("*")
          .single();
      }

      const { data: updatedTx, error: txUpdateErr } = txUpdateRes;
      if (txUpdateErr || !updatedTx) {
        return apiError(
          "Failed to release inspection fee from escrow.",
          "ESCROW_RELEASE_FAILED",
          409
        );
      }

      const { data: updatedBooking, error: bookingUpdateErr } = await admin
        .from("bookings")
        .update({
          status: "HANDOVER_COMPLETED",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "HANDOVER_REVIEW")
        .select("*")
        .single();

      if (bookingUpdateErr || !updatedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      await admin
        .from("availability_slots")
        .update({ is_locked: false })
        .eq("id", booking.slot_id);

      return apiOk(
        {
          booking: updatedBooking as Booking,
          transaction: updatedTx as EscrowTransaction,
          released_amount: Number(updatedTx.amount ?? INSPECTION_FEE_IDR),
        },
        200
      );
    }

    if (typedAction === "confirm_complete") {
      if (booking.status !== "PENDING_CONFIRMATION") {
        return apiError(
          `Cannot confirm completion from booking status '${booking.status}'. Expected 'PENDING_CONFIRMATION'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      if (
        !isRepairBalancePaid({
          bookingStatus: booking.status,
          totalQuote: booking.total_quote,
          remainingAmount: booking.remaining_amount,
          transactions,
        })
      ) {
        return apiError(
          "Repair balance must be paid before confirming completion.",
          "REPAIR_BALANCE_UNPAID",
          409
        );
      }

      const heldTxsToRelease = transactions.filter(
        (tx) => tx.status === "HELD_IN_ESCROW"
      );
      const releasedTxs: EscrowTransaction[] = [];

      for (const tx of heldTxsToRelease) {
        const nextLog = appendAuditLog(tx.webhook_event_log, {
          event: "confirm_complete",
          actor_role: "homeowner",
          timestamp: nowIso,
          amount: tx.amount,
          stage: tx.stage,
        });
        let res = await admin
          .from("escrow_transactions")
          .update({
            status: "PAID_OUT",
            actor_role: "homeowner",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", tx.id)
          .eq("status", "HELD_IN_ESCROW")
          .select("*")
          .maybeSingle();

        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .update({
              status: "PAID_OUT",
              updated_at: nowIso,
            })
            .eq("id", tx.id)
            .eq("status", "HELD_IN_ESCROW")
            .select("*")
            .maybeSingle();
        }

        if (res.error) {
          return apiError(
            "Failed to release held escrow transactions.",
            "ESCROW_RELEASE_FAILED",
            500
          );
        }
        if (res.data) {
          releasedTxs.push(res.data as EscrowTransaction);
        }
      }

      const { data: completedBooking, error: completeErr } = await admin
        .from("bookings")
        .update({
          status: "COMPLETED",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "PENDING_CONFIRMATION")
        .select("*")
        .single();

      if (completeErr || !completedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      await admin
        .from("availability_slots")
        .update({ is_locked: false })
        .eq("id", booking.slot_id);

      return apiOk(
        {
          booking: completedBooking as Booking,
          released_transactions: (releasedTxs ?? []) as EscrowTransaction[],
        },
        200
      );
    }

    if (typedAction === "submit_review") {
      const reviewCheck = validateReviewSubmission({
        rating: Number(body.rating),
        tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
        comment: typeof body.comment === "string" ? body.comment : "",
      });

      if (!reviewCheck.ok) {
        return apiError(reviewCheck.error, "INVALID_REVIEW", 400);
      }

      const stage2Paid = isRepairBalancePaid({
        bookingStatus: booking.status,
        totalQuote: booking.total_quote,
        remainingAmount: booking.remaining_amount,
        transactions,
      });

      if (!stage2Paid) {
        return apiError(
          "Complete your repair payment before submitting a review.",
          "REPAIR_BALANCE_UNPAID",
          409
        );
      }

      const reviewableStatus =
        booking.status === "PENDING_CONFIRMATION" ||
        booking.status === "COMPLETED";

      if (!reviewableStatus) {
        return apiError(
          `Cannot submit a review from booking status '${booking.status}'. Wait until the repair is completed.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const quickCheckIn =
        typeof body.quick_checkin === "string" && body.quick_checkin.trim()
          ? body.quick_checkin.trim().slice(0, 60)
          : null;

      const targetTx =
        transactions.find((tx) => tx.stage === "REPAIR_BALANCE") ??
        transactions[0] ??
        null;

      if (targetTx) {
        const existingReview = normalizeAuditLog(
          targetTx.webhook_event_log
        ).find((ev) => ev.event === "submit_review");
        if (existingReview) {
          return apiOk(
            {
              booking_id: booking.id,
              duplicate: true,
              review: {
                rating:
                  typeof existingReview.review_rating === "number"
                    ? existingReview.review_rating
                    : reviewCheck.rating,
                quick_checkin:
                  typeof existingReview.review_quick_checkin === "string"
                    ? existingReview.review_quick_checkin
                    : null,
                tags: Array.isArray(existingReview.review_tags)
                  ? existingReview.review_tags
                  : reviewCheck.tags,
                comment:
                  typeof existingReview.review_comment === "string"
                    ? existingReview.review_comment
                    : "",
                submitted_at: existingReview.timestamp || nowIso,
              },
            },
            200
          );
        }

        const authorName =
          typeof body.author_name === "string" && body.author_name.trim()
            ? body.author_name.trim().slice(0, 60)
            : "Verified Homeowner";
        const serviceCategory =
          typeof body.service_category === "string" && body.service_category.trim()
            ? body.service_category.trim().slice(0, 32)
            : undefined;
        const reviewArea =
          typeof body.area === "string" && body.area.trim()
            ? body.area.trim().slice(0, 60)
            : booking.masked_area || undefined;

        const customerReviewObj: DynamicCustomerReview = {
          id: `rev-${booking.id}`,
          booking_id: booking.id,
          technician_id: booking.technician_id,
          author_name: authorName,
          area: reviewArea,
          rating: reviewCheck.rating,
          comment: reviewCheck.comment,
          tags: reviewCheck.tags,
          service_category: serviceCategory,
          created_at: nowIso,
        };

        const noteSummary = quickCheckIn
          ? `rating:${reviewCheck.rating} | checkin:${quickCheckIn}`
          : `rating:${reviewCheck.rating}`;
        const nextLog = appendAuditLog(targetTx.webhook_event_log, {
          event: "submit_review",
          actor_role: "homeowner",
          timestamp: nowIso,
          amount: targetTx.amount,
          stage: targetTx.stage,
          note: noteSummary,
          review_rating: reviewCheck.rating,
          review_quick_checkin: quickCheckIn,
          review_tags: reviewCheck.tags,
          review_comment: reviewCheck.comment,
        });

        // Merge customer_review into existing JSONB without overwriting handover report fields
        const mergedHandoverJson = {
          ...(targetTx.diagnostic_handover_report ?? {}),
          customer_review: customerReviewObj,
        };

        const updateRes = await admin
          .from("escrow_transactions")
          .update({
            actor_role: "homeowner",
            webhook_event_log: nextLog,
            diagnostic_handover_report: mergedHandoverJson,
            updated_at: nowIso,
          })
          .eq("id", targetTx.id);
        if (updateRes.error && !isMissingColumnError(updateRes.error)) {
          // Non-fatal audit log error; review still accepted
        }

        // Recalculate and persist updated technicians.rating in DB
        try {
          const { data: techRow } = await admin
            .from("technicians")
            .select("id, rating, jobs_count, trade_category")
            .eq("id", booking.technician_id)
            .maybeSingle();

          if (techRow) {
            const summary = computeTechnicianReviewSummary({
              techId: booking.technician_id,
              baselineRating: Number(techRow.rating ?? 4.9),
              baselineCount: Number(techRow.jobs_count ?? 1),
              submittedReviews: [customerReviewObj],
              tradeCategory: techRow.trade_category,
            });
            await admin
              .from("technicians")
              .update({ rating: summary.averageRating })
              .eq("id", booking.technician_id);
          }
        } catch {
          // Non-fatal rating cache update
        }

        return apiOk(
          {
            booking_id: booking.id,
            review: {
              ...customerReviewObj,
              quick_checkin: quickCheckIn,
              submitted_at: nowIso,
            },
          },
          200
        );
      }

      return apiOk(
        {
          booking_id: booking.id,
          review: {
            id: `rev-${booking.id}`,
            booking_id: booking.id,
            technician_id: booking.technician_id,
            author_name:
              typeof body.author_name === "string" && body.author_name.trim()
                ? body.author_name.trim().slice(0, 60)
                : "Verified Homeowner",
            rating: reviewCheck.rating,
            quick_checkin: quickCheckIn,
            tags: reviewCheck.tags,
            comment: reviewCheck.comment,
            created_at: nowIso,
            submitted_at: nowIso,
          },
        },
        200
      );
    }

    if (typedAction === "withdraw_dispute") {
      if (booking.status !== "DISPUTED") {
        return apiError(
          `Cannot withdraw dispute from booking status '${booking.status}'. Expected 'DISPUTED'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const hasTerminalSettlement = transactions.some(
        (tx) => tx.status === "PAID_OUT" || tx.status === "REFUNDED"
      );
      if (hasTerminalSettlement) {
        return apiError(
          "Cannot withdraw dispute after escrow funds have already been paid out or refunded.",
          "ALREADY_SETTLED",
          409
        );
      }

      const disputedTxsToRestore = transactions.filter(
        (tx) => tx.status === "DISPUTED"
      );
      const restoredTxs: EscrowTransaction[] = [];

      for (const tx of disputedTxsToRestore) {
        const nextLog = appendAuditLog(tx.webhook_event_log, {
          event: "withdraw_dispute",
          actor_role: "homeowner",
          timestamp: nowIso,
          amount: tx.amount,
          stage: tx.stage,
        });
        let res = await admin
          .from("escrow_transactions")
          .update({
            status: "HELD_IN_ESCROW",
            actor_role: "homeowner",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", tx.id)
          .eq("status", "DISPUTED")
          .select("*")
          .maybeSingle();

        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .update({
              status: "HELD_IN_ESCROW",
              updated_at: nowIso,
            })
            .eq("id", tx.id)
            .eq("status", "DISPUTED")
            .select("*")
            .maybeSingle();
        }

        if (res.error) {
          return apiError(
            "Failed to restore disputed escrow transactions.",
            "ESCROW_RESTORE_FAILED",
            500
          );
        }
        if (res.data) {
          restoredTxs.push(res.data as EscrowTransaction);
        }
      }

      const origin = booking.issue_report?.dispute_origin ?? null;
      const hasHandoverReport = transactions.some(
        (tx) =>
          tx.stage === "INSPECTION_FEE" &&
          hasRealHandoverReport(tx.diagnostic_handover_report)
      );
      const hasRepairBalance = transactions.some(
        (tx) =>
          tx.stage === "REPAIR_BALANCE" &&
          (tx.status === "DISPUTED" || tx.status === "HELD_IN_ESCROW")
      );
      let restoreStatus:
        | "HANDOVER_REVIEW"
        | "PENDING_CONFIRMATION"
        | "QUOTE_SENT";
      if (origin === "quote") {
        restoreStatus = "QUOTE_SENT";
      } else if (origin === "handover") {
        restoreStatus = "HANDOVER_REVIEW";
      } else if (origin === "completion") {
        restoreStatus = "PENDING_CONFIRMATION";
      } else if (booking.issue_report?.previous_status === "QUOTE_SENT") {
        restoreStatus = "QUOTE_SENT";
      } else if (
        booking.issue_report?.previous_status === "HANDOVER_REVIEW" ||
        (booking.issue_report?.previous_status !== "PENDING_CONFIRMATION" &&
          hasHandoverReport &&
          !hasRepairBalance)
      ) {
        restoreStatus = "HANDOVER_REVIEW";
      } else {
        restoreStatus = "PENDING_CONFIRMATION";
      }

      const { data: restoredBooking, error: withdrawErr } = await admin
        .from("bookings")
        .update({
          status: restoreStatus,
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "DISPUTED")
        .select("*")
        .single();

      if (withdrawErr || !restoredBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      return apiOk(
        {
          booking: restoredBooking as Booking,
          restored_transactions: restoredTxs,
          restored_status: restoreStatus,
        },
        200
      );
    }

    if (typedAction === "accept_refund") {
      if (booking.status !== "DISPUTED") {
        return apiError(
          `Cannot accept refund from booking status '${booking.status}'. Expected 'DISPUTED'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const hasTerminalSettlement = transactions.some(
        (tx) => tx.status === "PAID_OUT" || tx.status === "REFUNDED"
      );
      if (hasTerminalSettlement) {
        return apiError(
          "Escrow funds have already been paid out or refunded.",
          "ALREADY_SETTLED",
          409
        );
      }

      const refundableTxs = transactions.filter(
        (tx) => tx.status === "DISPUTED" || tx.status === "HELD_IN_ESCROW"
      );
      const refundedTxs: EscrowTransaction[] = [];

      for (const tx of refundableTxs) {
        const nextLog = appendAuditLog(tx.webhook_event_log, {
          event: "accept_refund",
          actor_role: "technician",
          timestamp: nowIso,
          amount: tx.amount,
          stage: tx.stage,
        });
        let res = await admin
          .from("escrow_transactions")
          .update({
            status: "REFUNDED",
            actor_role: "technician",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", tx.id)
          .eq("status", tx.status)
          .select("*")
          .maybeSingle();

        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .update({
              status: "REFUNDED",
              updated_at: nowIso,
            })
            .eq("id", tx.id)
            .eq("status", tx.status)
            .select("*")
            .maybeSingle();
        }

        if (res.error) {
          return apiError(
            "Failed to refund disputed escrow transactions.",
            "ESCROW_REFUND_FAILED",
            500
          );
        }
        if (res.data) {
          refundedTxs.push(res.data as EscrowTransaction);
        }
      }

      const { data: refundedBooking, error: refundErr } = await admin
        .from("bookings")
        .update({
          status: "REFUNDED",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "DISPUTED")
        .select("*")
        .single();

      if (refundErr || !refundedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      await admin
        .from("availability_slots")
        .update({ is_locked: false })
        .eq("id", booking.slot_id);

      const refundedAmount = refundedTxs.reduce(
        (sum, tx) => sum + Number(tx.amount ?? 0),
        0
      );

      return apiOk(
        {
          booking: refundedBooking as Booking,
          refunded_transactions: refundedTxs,
          refunded_amount: refundedAmount,
        },
        200
      );
    }

    if (typedAction === "escalate_cs") {
      if (booking.status !== "DISPUTED") {
        return apiError(
          `Cannot escalate to support from booking status '${booking.status}'. Expected 'DISPUTED'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const note =
        typeof body.note === "string" && body.note.trim()
          ? body.note.trim()
          : undefined;

      const disputedTxs = transactions.filter(
        (tx) => tx.status === "DISPUTED" || tx.status === "HELD_IN_ESCROW"
      );
      const frozenTxs: EscrowTransaction[] = [];

      for (const tx of disputedTxs) {
        const nextLog = appendAuditLog(tx.webhook_event_log, {
          event: "escalate_cs",
          actor_role: "technician",
          timestamp: nowIso,
          amount: tx.amount,
          stage: tx.stage,
          ...(note ? { note } : {}),
        });
        let res = await admin
          .from("escrow_transactions")
          .update({
            status: "DISPUTED",
            actor_role: "technician",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", tx.id)
          .select("*")
          .maybeSingle();

        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .update({
              status: "DISPUTED",
              updated_at: nowIso,
            })
            .eq("id", tx.id)
            .select("*")
            .maybeSingle();
        }

        if (res.data) {
          frozenTxs.push(res.data as EscrowTransaction);
        }
      }

      const { data: escalatedBooking, error: escalateErr } = await admin
        .from("bookings")
        .update({
          status: "UNDER_CS_REVIEW",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "DISPUTED")
        .select("*")
        .single();

      if (escalateErr || !escalatedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      return apiOk(
        {
          booking: escalatedBooking as Booking,
          frozen_transactions: frozenTxs,
        },
        200
      );
    }

    if (typedAction === "cancel_refund") {
      if (booking.status !== "REBOOK_REQUIRED") {
        return apiError(
          `Cannot cancel for instant refund from booking status '${booking.status}'. Expected 'REBOOK_REQUIRED'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const heldTxs = transactions.filter(
        (tx) => tx.status === "HELD_IN_ESCROW"
      );
      const refundedTxs: EscrowTransaction[] = [];

      for (const tx of heldTxs) {
        const nextLog = appendAuditLog(tx.webhook_event_log, {
          event: "cancel_refund",
          actor_role: "homeowner",
          timestamp: nowIso,
          amount: tx.amount,
          stage: tx.stage,
        });
        let res = await admin
          .from("escrow_transactions")
          .update({
            status: "REFUNDED",
            actor_role: "homeowner",
            webhook_event_log: nextLog,
            updated_at: nowIso,
          })
          .eq("id", tx.id)
          .eq("status", "HELD_IN_ESCROW")
          .select("*")
          .maybeSingle();

        if (isMissingColumnError(res.error)) {
          res = await admin
            .from("escrow_transactions")
            .update({
              status: "REFUNDED",
              updated_at: nowIso,
            })
            .eq("id", tx.id)
            .eq("status", "HELD_IN_ESCROW")
            .select("*")
            .maybeSingle();
        }

        if (res.error) {
          return apiError(
            "Failed to refund inspection fee from escrow.",
            "ESCROW_REFUND_FAILED",
            500
          );
        }
        if (res.data) {
          refundedTxs.push(res.data as EscrowTransaction);
        }
      }

      const { data: refundedBooking, error: cancelRefundErr } = await admin
        .from("bookings")
        .update({
          status: "REFUNDED",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "REBOOK_REQUIRED")
        .select("*")
        .single();

      if (cancelRefundErr || !refundedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      await admin
        .from("availability_slots")
        .update({ is_locked: false })
        .eq("id", booking.slot_id);

      const refundedAmount = refundedTxs.reduce(
        (sum, tx) => sum + Number(tx.amount ?? 0),
        0
      );

      return apiOk(
        {
          booking: refundedBooking as Booking,
          refunded_transactions: refundedTxs,
          refunded_amount: refundedAmount,
        },
        200
      );
    }

    if (typedAction === "submit_dispute_clarification") {
      if (booking.status !== "DISPUTED" && booking.status !== "UNDER_CS_REVIEW") {
        return apiError(
          `Cannot submit clarification from booking status '${booking.status}'. Expected 'DISPUTED' or 'UNDER_CS_REVIEW'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const clarification =
        typeof body.clarification === "string"
          ? body.clarification.trim().slice(0, 600)
          : typeof body.note === "string"
            ? body.note.trim().slice(0, 600)
            : "";

      if (clarification.length < 5) {
        return apiError(
          "Please enter at least 5 characters for your clarification note.",
          "MISSING_CLARIFICATION",
          400
        );
      }

      const updatedIssueReport: IssueReportRecord = {
        ...(booking.issue_report ?? {
          reason: "Homeowner issue report",
          reported_at: nowIso,
        }),
        technician_clarification: clarification,
        technician_clarification_at: nowIso,
      };

      const { data: updatedBooking, error: clarErr } = await admin
        .from("bookings")
        .update({
          issue_report: updatedIssueReport,
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .select("*")
        .single();

      if (clarErr || !updatedBooking) {
        return apiError(
          "Failed to save technician clarification.",
          "CLARIFICATION_SAVE_FAILED",
          500
        );
      }

      return apiOk(
        {
          booking: updatedBooking as Booking,
          clarification,
          submitted_at: nowIso,
        },
        200
      );
    }

    // action === "report_issue"
    const hasPaidOutOrRefunded = transactions.some(
      (tx) => tx.status === "PAID_OUT" || tx.status === "REFUNDED"
    );
    if (
      booking.status === "COMPLETED" ||
      booking.status === "HANDOVER_COMPLETED" ||
      booking.status === "REFUNDED" ||
      hasPaidOutOrRefunded
    ) {
      return apiError(
        "Cannot report an issue after the booking is completed or escrow funds have already been settled.",
        "ALREADY_SETTLED",
        409
      );
    }

    if (
      booking.status !== "PENDING_CONFIRMATION" &&
      booking.status !== "HANDOVER_REVIEW" &&
      booking.status !== "QUOTE_SENT"
    ) {
      return apiError(
        `Cannot report an issue from booking status '${booking.status}'. Expected 'QUOTE_SENT', 'PENDING_CONFIRMATION', or 'HANDOVER_REVIEW'.`,
        "INVALID_STATE_TRANSITION",
        409
      );
    }

    const previousStatus:
      | "HANDOVER_REVIEW"
      | "PENDING_CONFIRMATION"
      | "QUOTE_SENT" = booking.status;

    const reasonRaw =
      typeof body.reason === "string"
        ? body.reason
        : typeof body.description === "string"
          ? body.description
          : "";
    const reason = reasonRaw.trim();
    if (!reason) {
      return apiError(
        "Issue reason or description is required and cannot be empty.",
        "MISSING_ISSUE_DESCRIPTION",
        400
      );
    }

    const disputeOrigin: DisputeOrigin =
      previousStatus === "QUOTE_SENT"
        ? "quote"
        : previousStatus === "HANDOVER_REVIEW"
          ? "handover"
          : "completion";

    const existingIssueReport =
      booking.issue_report && typeof booking.issue_report === "object"
        ? booking.issue_report
        : {};

    const issueReport: IssueReportRecord = {
      ...existingIssueReport,
      category:
        typeof body.category === "string" && body.category.trim()
          ? body.category.trim()
          : "general",
      reason,
      photo_url:
        typeof body.photo_url === "string" && body.photo_url.trim()
          ? body.photo_url.trim()
          : null,
      reported_by: isValidUuid(body.reported_by)
        ? body.reported_by.trim()
        : null,
      reported_at: nowIso,
      previous_status: previousStatus,
      dispute_origin: disputeOrigin,
    };

    const heldTxsToFreeze = transactions.filter(
      (tx) => tx.status === "HELD_IN_ESCROW"
    );
    const frozenTxs: EscrowTransaction[] = [];

    for (const tx of heldTxsToFreeze) {
      const nextLog = appendAuditLog(tx.webhook_event_log, {
        event: "report_issue",
        actor_role: "homeowner",
        timestamp: nowIso,
        amount: tx.amount,
        stage: tx.stage,
      });
      let res = await admin
        .from("escrow_transactions")
        .update({
          status: "DISPUTED",
          actor_role: "homeowner",
          webhook_event_log: nextLog,
          updated_at: nowIso,
        })
        .eq("id", tx.id)
        .eq("status", "HELD_IN_ESCROW")
        .select("*")
        .maybeSingle();

      if (isMissingColumnError(res.error)) {
        res = await admin
          .from("escrow_transactions")
          .update({
            status: "DISPUTED",
            updated_at: nowIso,
          })
          .eq("id", tx.id)
          .eq("status", "HELD_IN_ESCROW")
          .select("*")
          .maybeSingle();
      }

      if (res.error) {
        return apiError(
          "Failed to freeze escrow transactions for dispute.",
          "ESCROW_FREEZE_FAILED",
          500
        );
      }
      if (res.data) {
        frozenTxs.push(res.data as EscrowTransaction);
      }
    }

    const { data: disputedBooking, error: disputeErr } = await admin
      .from("bookings")
      .update({
        status: "DISPUTED",
        issue_report: issueReport,
        updated_at: nowIso,
      })
      .eq("id", booking.id)
      .eq("status", previousStatus)
      .select("*")
      .single();

    if (disputeErr || !disputedBooking) {
      return apiError(
        "Booking status changed concurrently; please refresh.",
        "INVALID_STATE_TRANSITION",
        409
      );
    }

    return apiOk(
      {
        booking: disputedBooking as Booking,
        frozen_transactions: (frozenTxs ?? []) as EscrowTransaction[],
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process escrow action.";
    return apiError(message, "ESCROW_ACTION_FAILED", 500);
  }
}
