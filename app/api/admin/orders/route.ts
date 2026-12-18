import { apiError, apiOk, createSupabaseAdmin } from "@/lib/supabase";
import { requireAdminAuth } from "@/lib/adminAuth";
import type {
  Booking,
  BookingStatus,
  EscrowTransaction,
  ServiceRequest,
  TradeCategory,
} from "@/types/database";

export type AdminOrderStatusBucket =
  | "ongoing"
  | "completed"
  | "cancelled_refunded"
  | "disputed";

export type AdminOrderServiceType = "onsite" | "online_consult";

export interface AdminOrderItem {
  id: string;
  order_code: string;
  service_type: AdminOrderServiceType;
  service_label: "On-Site Verified Pro" | "Online Tech Consultant";
  trade_category: TradeCategory;
  category_label: "AC Repair" | "Plumbing" | "Electrical";
  homeowner_name: string;
  technician_name: string;
  issue_summary: string;
  amount_idr: number;
  stage1_amount_idr?: number;
  stage2_amount_idr?: number;
  consult_credit_applied?: boolean;
  escrow_status_label: string;
  escrow_tone: "held" | "hold48h" | "mediation" | "released" | "refunded" | "pending";
  stage_label: string;
  status_bucket: AdminOrderStatusBucket;
  updated_at: string;
}

const CATEGORY_LABELS: Record<TradeCategory, "AC Repair" | "Plumbing" | "Electrical"> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

function normalizeCategory(raw: unknown): TradeCategory {
  if (raw === "plumbing" || raw === "electrical") return raw;
  return "ac";
}

function mapBookingStage(status: BookingStatus): {
  label: string;
  bucket: AdminOrderStatusBucket;
} {
  switch (status) {
    case "WAITING_TECH":
      return { label: "Waiting for Technician", bucket: "ongoing" };
    case "ACCEPTED":
      return { label: "Technician En Route", bucket: "ongoing" };
    case "REBOOK_REQUIRED":
      return { label: "Waiting for Backup Technician", bucket: "ongoing" };
    case "QUOTE_SENT":
      return { label: "Quote Sent", bucket: "ongoing" };
    case "IN_PROGRESS":
      return { label: "Repair In Progress", bucket: "ongoing" };
    case "DECLINED_PENDING_REPORT":
      return { label: "Inspection Report Pending", bucket: "ongoing" };
    case "HANDOVER_REVIEW":
      return { label: "Handover Report Review", bucket: "ongoing" };
    case "PENDING_CONFIRMATION":
      return { label: "Awaiting Homeowner Confirmation", bucket: "ongoing" };
    case "COMPLETED":
      return { label: "Completed", bucket: "completed" };
    case "HANDOVER_COMPLETED":
      return { label: "Inspection Completed", bucket: "completed" };
    case "DISPUTED":
      return { label: "Dispute Under Review", bucket: "disputed" };
    case "UNDER_CS_REVIEW":
      return { label: "Under Support Review", bucket: "disputed" };
    case "REFUNDED":
      return { label: "Refunded", bucket: "cancelled_refunded" };
    case "CANCELLED":
    default:
      return { label: "Cancelled", bucket: "cancelled_refunded" };
  }
}

function mapConsultStage(rawStatus: unknown, paymentStatus: unknown): {
  label: string;
  bucket: AdminOrderStatusBucket;
} {
  const s = String(rawStatus || "").toUpperCase();
  const pay = String(paymentStatus || "").toUpperCase();
  if (s === "ACTIVE") {
    return { label: "Online Consultation Active", bucket: "ongoing" };
  }
  if (s === "WAITING_TECH") {
    return { label: "Waiting for Specialist", bucket: "ongoing" };
  }
  if (s === "PENDING_PAYMENT" || pay === "UNPAID") {
    return { label: "Awaiting Payment", bucket: "ongoing" };
  }
  if (s === "COMPLETED_DIY") {
    return { label: "Completed Remotely", bucket: "completed" };
  }
  if (s === "ESCALATED") {
    return { label: "Escalated to On-Site", bucket: "completed" };
  }
  if (s === "HAZARD_FLAGGED") {
    return { label: "Safety Hazard Flagged", bucket: "disputed" };
  }
  if (s === "CANCELLED" || s === "REFUNDED") {
    return { label: "Refunded", bucket: "cancelled_refunded" };
  }
  return { label: "Online Consultation Active", bucket: "ongoing" };
}

export async function GET(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  try {
    const url = new URL(request.url);
    const statusFilter = (url.searchParams.get("status") || "all").toLowerCase();
    const categoryFilter = (url.searchParams.get("category") || "all").toLowerCase();
    const serviceFilter = (url.searchParams.get("service") || "all").toLowerCase();
    const query = (url.searchParams.get("q") || "").trim().toLowerCase();

    const admin = createSupabaseAdmin();
    const [
      { data: bookingRows, error: bookingErr },
      { data: txRows },
      { data: reqRows },
      { data: techRows },
      { data: profileRows },
    ] = await Promise.all([
      admin.from("bookings").select("*"),
      admin.from("escrow_transactions").select("booking_id, stage, amount, status"),
      admin
        .from("service_requests")
        .select("id, homeowner_id, description, ai_triage_json, created_at"),
      admin.from("technicians").select("id, user_id, trade_category"),
      admin.from("profiles").select("id, full_name"),
    ]);

    if (bookingErr) {
      return apiError(
        "Failed to load orders for admin console.",
        "ADMIN_ORDERS_QUERY_FAILED",
        500
      );
    }

    const reqMap = new Map<
      string,
      Pick<
        ServiceRequest,
        "id" | "homeowner_id" | "description" | "ai_triage_json" | "created_at"
      >
    >();
    for (const r of (reqRows ?? []) as Array<
      Pick<
        ServiceRequest,
        "id" | "homeowner_id" | "description" | "ai_triage_json" | "created_at"
      >
    >) {
      reqMap.set(String(r.id), r);
    }

    const techMap = new Map<
      string,
      { user_id: string; trade_category: TradeCategory }
    >();
    for (const t of (techRows ?? []) as Array<{
      id: string;
      user_id: string;
      trade_category?: string;
    }>) {
      techMap.set(String(t.id), {
        user_id: String(t.user_id),
        trade_category: normalizeCategory(t.trade_category),
      });
    }

    const profileMap = new Map<string, string>();
    for (const p of (profileRows ?? []) as Array<{
      id: string;
      full_name: string;
    }>) {
      profileMap.set(String(p.id), p.full_name);
    }

    const amountByBooking = new Map<string, number>();
    const txDetailsByBooking = new Map<
      string,
      { stage1: number; stage2: number; statuses: string[] }
    >();
    for (const tx of (txRows ?? []) as Array<
      Pick<EscrowTransaction, "booking_id" | "stage" | "amount" | "status">
    >) {
      if (tx.status === "EXPIRED" || tx.status === "FAILED") continue;
      const amt = Number(tx.amount ?? 0);
      const cur = amountByBooking.get(tx.booking_id) ?? 0;
      amountByBooking.set(tx.booking_id, cur + amt);
      const entry = txDetailsByBooking.get(tx.booking_id) ?? {
        stage1: 0,
        stage2: 0,
        statuses: [],
      };
      if (tx.stage === "INSPECTION_FEE") {
        entry.stage1 = Math.max(entry.stage1, Math.round(amt));
      } else {
        entry.stage2 = Math.max(entry.stage2, Math.round(amt));
      }
      entry.statuses.push(String(tx.status));
      txDetailsByBooking.set(tx.booking_id, entry);
    }

    function resolveOrderEscrow(
      status: BookingStatus,
      txStatuses: string[]
    ): { label: string; tone: AdminOrderItem["escrow_tone"] } {
      if (
        status === "DISPUTED" ||
        status === "UNDER_CS_REVIEW" ||
        txStatuses.includes("DISPUTED")
      ) {
        return {
          label:
            status === "UNDER_CS_REVIEW"
              ? "Held in Escrow (Support Mediation)"
              : "Held in Escrow (Mediation)",
          tone: "mediation",
        };
      }
      if (status === "PENDING_CONFIRMATION") {
        return { label: "Held in Escrow (48h Hold)", tone: "hold48h" };
      }
      if (status === "COMPLETED" || status === "HANDOVER_COMPLETED") {
        return { label: "Released to Technician", tone: "released" };
      }
      if (status === "REFUNDED") {
        return { label: "Refunded to Homeowner", tone: "refunded" };
      }
      if (status === "CANCELLED") {
        return { label: "Cancelled", tone: "pending" };
      }
      if (txStatuses.includes("HELD_IN_ESCROW")) {
        return { label: "Held in Escrow", tone: "held" };
      }
      return { label: "Awaiting Payment", tone: "pending" };
    }

    const onsiteOrders: AdminOrderItem[] = ((bookingRows ?? []) as Booking[]).map(
      (b) => {
        const req = reqMap.get(b.request_id);
        const tech = techMap.get(b.technician_id);
        const triage = req?.ai_triage_json as Record<string, unknown> | null;
        const category = normalizeCategory(
          triage?.trade_category ?? tech?.trade_category
        );
        const homeownerName =
          (req?.homeowner_id && profileMap.get(req.homeowner_id)) || "Homeowner";
        const technicianName =
          (tech?.user_id && profileMap.get(tech.user_id)) || "Verified Pro";
        const issueSummary =
          (typeof triage?.issue_summary === "string" && triage.issue_summary.trim()) ||
          (req?.description && req.description.trim()) ||
          "Home Repair Visit";
        const stage = mapBookingStage(b.status);
        const txDetail = txDetailsByBooking.get(b.id) ?? {
          stage1: 0,
          stage2: 0,
          statuses: [],
        };
        const escrowSummary = resolveOrderEscrow(b.status, txDetail.statuses);
        const protectedAmount =
          amountByBooking.get(b.id) ??
          (typeof b.total_quote === "number" && b.total_quote > 0
            ? b.total_quote
            : 35000);

        return {
          id: `onsite-${b.id}`,
          order_code: `TM-${b.id.slice(0, 6).toUpperCase()}`,
          service_type: "onsite",
          service_label: "On-Site Verified Pro",
          trade_category: category,
          category_label: CATEGORY_LABELS[category],
          homeowner_name: homeownerName,
          technician_name: technicianName,
          issue_summary: issueSummary,
          amount_idr: Math.max(0, Math.round(protectedAmount)),
          stage1_amount_idr: txDetail.stage1,
          stage2_amount_idr: txDetail.stage2,
          consult_credit_applied:
            txDetail.stage1 > 0 && txDetail.stage1 < 35000,
          escrow_status_label: escrowSummary.label,
          escrow_tone: escrowSummary.tone,
          stage_label: stage.label,
          status_bucket: stage.bucket,
          updated_at: b.updated_at || b.created_at || new Date().toISOString(),
        };
      }
    );

    const consultOrders: AdminOrderItem[] = [];
    for (const req of reqMap.values()) {
      const triage = req.ai_triage_json as Record<string, unknown> | null;
      const oc =
        triage &&
        typeof triage.online_consult === "object" &&
        triage.online_consult !== null &&
        !Array.isArray(triage.online_consult)
          ? (triage.online_consult as Record<string, unknown>)
          : null;
      if (!oc) continue;

      const rawOrderId =
        typeof oc.order_id === "string" && oc.order_id.trim()
          ? oc.order_id.trim()
          : typeof oc.gateway_order_id === "string" && oc.gateway_order_id.trim()
            ? oc.gateway_order_id.trim()
            : "";
      const orderCode = rawOrderId.startsWith("TM-CONS-")
        ? rawOrderId
        : `TM-CONS-${req.id.slice(0, 6).toUpperCase()}`;

      const category = normalizeCategory(triage?.trade_category);
      const homeownerName =
        (req.homeowner_id && profileMap.get(req.homeowner_id)) || "Homeowner";
      const assignedTechId =
        typeof oc.assigned_technician_id === "string"
          ? oc.assigned_technician_id
          : typeof oc.technician_id === "string"
            ? oc.technician_id
            : "";
      const assignedTech = assignedTechId ? techMap.get(assignedTechId) : undefined;
      const technicianName =
        (typeof oc.assigned_technician_name === "string" &&
          oc.assigned_technician_name.trim()) ||
        (typeof oc.technician_name === "string" && oc.technician_name.trim()) ||
        (assignedTech?.user_id && profileMap.get(assignedTech.user_id)) ||
        "Waiting for Specialist";
      const issueSummary =
        (typeof triage?.issue_summary === "string" && triage.issue_summary.trim()) ||
        (req.description && req.description.trim()) ||
        "Online Technical Consultation";
      const rawAmount = Number(oc.fee_idr ?? oc.amount ?? 15000);
      const amountIdr =
        Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 15000;
      const stage = mapConsultStage(oc.status, oc.payment_status);
      const updatedAt =
        (typeof oc.updated_at === "string" && oc.updated_at) ||
        (typeof oc.paid_at === "string" && oc.paid_at) ||
        (typeof oc.created_at === "string" && oc.created_at) ||
        req.created_at ||
        new Date().toISOString();

      const consultPaid = String(oc.payment_status || "").toUpperCase() === "PAID";
      consultOrders.push({
        id: `consult-${req.id}`,
        order_code: orderCode,
        service_type: "online_consult",
        service_label: "Online Tech Consultant",
        trade_category: category,
        category_label: CATEGORY_LABELS[category],
        homeowner_name: homeownerName,
        technician_name: technicianName,
        issue_summary: issueSummary,
        amount_idr: amountIdr,
        escrow_status_label: consultPaid ? "Paid (Consult Credit Eligible)" : "Awaiting Payment",
        escrow_tone: consultPaid ? "released" : "pending",
        stage_label: stage.label,
        status_bucket: stage.bucket,
        updated_at: updatedAt,
      });
    }

    const allOrders = [...onsiteOrders, ...consultOrders].sort(
      (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)
    );

    const counts = {
      ongoing: allOrders.filter((o) => o.status_bucket === "ongoing").length,
      completed: allOrders.filter((o) => o.status_bucket === "completed").length,
      cancelled_refunded: allOrders.filter(
        (o) => o.status_bucket === "cancelled_refunded"
      ).length,
      disputed: allOrders.filter((o) => o.status_bucket === "disputed").length,
      all: allOrders.length,
    };

    const filtered = allOrders.filter((order) => {
      if (
        statusFilter === "ongoing" ||
        statusFilter === "completed" ||
        statusFilter === "cancelled_refunded" ||
        statusFilter === "disputed"
      ) {
        if (order.status_bucket !== statusFilter) return false;
      }
      if (
        categoryFilter === "ac" ||
        categoryFilter === "plumbing" ||
        categoryFilter === "electrical"
      ) {
        if (order.trade_category !== categoryFilter) return false;
      }
      if (serviceFilter === "onsite" || serviceFilter === "online_consult") {
        if (order.service_type !== serviceFilter) return false;
      }
      if (query) {
        const hay =
          `${order.order_code} ${order.homeowner_name} ${order.technician_name} ${order.category_label} ${order.service_label} ${order.issue_summary} ${order.stage_label}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    return apiOk(
      {
        orders: filtered,
        counts,
        ongoing_orders_count: counts.ongoing,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load orders.";
    return apiError(message, "ADMIN_ORDERS_FAILED", 500);
  }
}
