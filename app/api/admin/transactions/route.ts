import { apiError, apiOk, createSupabaseAdmin } from "@/lib/supabase";
import { requireAdminAuth } from "@/lib/adminAuth";
import { getAdminDemoStore } from "@/lib/adminDemoStore";
import type {
  Booking,
  EscrowStatus,
  EscrowTransaction,
  ServiceRequest,
} from "@/types/database";

const STATUS_LABELS: Record<EscrowStatus, string> = {
  PENDING: "Awaiting Payment",
  HELD_IN_ESCROW: "Held in Escrow",
  PAID_OUT: "Paid Out",
  DISPUTED: "Held in Escrow (Mediation)",
  REFUNDED: "Refunded",
  EXPIRED: "Expired",
  FAILED: "Failed",
};

function resolveTxStatusLabel(
  txStatus: EscrowStatus,
  bookingStatus?: string | null
): string {
  if (
    txStatus === "DISPUTED" ||
    bookingStatus === "DISPUTED" ||
    bookingStatus === "UNDER_CS_REVIEW"
  ) {
    return bookingStatus === "UNDER_CS_REVIEW"
      ? "Held in Escrow (Support Mediation)"
      : "Held in Escrow (Mediation)";
  }
  if (txStatus === "HELD_IN_ESCROW" && bookingStatus === "PENDING_CONFIRMATION") {
    return "Held in Escrow (48h Hold)";
  }
  return STATUS_LABELS[txStatus] || "Pending";
}

function formatMethodLabel(raw?: string | null): string {
  const val = (raw || "").toUpperCase();
  if (val.includes("VA") || val.includes("BCA") || val.includes("MANDIRI") || val.includes("BNI") || val.includes("BRI")) {
    return "Bank VA";
  }
  return "QRIS";
}

function formatStageLabel(stage: string): string {
  return stage === "INSPECTION_FEE" ? "Inspection Fee" : "Repair Balance";
}

export async function GET(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  try {
    const url = new URL(request.url);
    const query = (url.searchParams.get("q") || "").trim().toLowerCase();
    const statusFilter = (url.searchParams.get("status") || "all").toLowerCase();

    const admin = createSupabaseAdmin();
    const [
      { data: txRows, error: txErr },
      { data: bookingRows },
      { data: reqRows },
      { data: techRows },
      { data: profileRows },
    ] = await Promise.all([
      admin
        .from("escrow_transactions")
        .select("*")
        .order("updated_at", { ascending: false }),
      admin.from("bookings").select("*"),
      admin.from("service_requests").select("id, homeowner_id, ai_triage_json, created_at"),
      admin.from("technicians").select("id, user_id, is_verified, verification_profile"),
      admin.from("profiles").select("id, full_name"),
    ]);

    if (txErr) {
      return apiError(
        "Failed to load escrow transactions.",
        "ADMIN_TX_QUERY_FAILED",
        500
      );
    }

    const bookingMap = new Map<string, Booking>();
    for (const b of (bookingRows ?? []) as Booking[]) {
      bookingMap.set(String(b.id), b);
    }
    const reqMap = new Map<
      string,
      Pick<ServiceRequest, "id" | "homeowner_id" | "ai_triage_json" | "created_at">
    >();
    for (const r of (reqRows ?? []) as Array<
      Pick<ServiceRequest, "id" | "homeowner_id" | "ai_triage_json" | "created_at">
    >) {
      reqMap.set(String(r.id), r);
    }
    const techUserMap = new Map<string, string>();
    for (const t of (techRows ?? []) as Array<{ id: string; user_id: string }>) {
      techUserMap.set(String(t.id), String(t.user_id));
    }
    const profileMap = new Map<string, string>();
    for (const p of (profileRows ?? []) as Array<{
      id: string;
      full_name: string;
    }>) {
      profileMap.set(String(p.id), p.full_name);
    }

    const typedTxs = (txRows ?? []) as EscrowTransaction[];
    const escrowRows = typedTxs.map((tx) => {
      const booking = bookingMap.get(tx.booking_id);
      const req = booking ? reqMap.get(booking.request_id) : undefined;
      const techUserId = booking ? techUserMap.get(booking.technician_id) : undefined;
      const homeownerName =
        (req?.homeowner_id && profileMap.get(req.homeowner_id)) || "Homeowner";
      const technicianName =
        (techUserId && profileMap.get(techUserId)) || "Verified Pro";
      const orderCode = `TM-${tx.booking_id.slice(0, 6).toUpperCase()}`;

      const amount = Number(tx.amount ?? 0);
      const consultCreditApplied =
        tx.stage === "INSPECTION_FEE" && amount > 0 && amount < 35000;
      const escrowContext =
        tx.status === "DISPUTED" ||
        booking?.status === "DISPUTED" ||
        booking?.status === "UNDER_CS_REVIEW"
          ? booking?.status === "UNDER_CS_REVIEW"
            ? "support_mediation"
            : "mediation"
          : tx.status === "HELD_IN_ESCROW" &&
              booking?.status === "PENDING_CONFIRMATION"
            ? "hold_48h"
            : tx.status === "HELD_IN_ESCROW"
              ? "held"
              : tx.status === "PAID_OUT"
                ? "released"
                : tx.status === "REFUNDED"
                  ? "refunded"
                  : "pending";

      return {
        id: tx.id,
        booking_id: tx.booking_id,
        order_code: orderCode,
        created_at: tx.updated_at || tx.created_at || new Date().toISOString(),
        homeowner_name: homeownerName,
        technician_name: technicianName,
        stage_key: String(tx.stage),
        stage_label: formatStageLabel(tx.stage),
        payment_method: formatMethodLabel(tx.payment_method),
        amount,
        consult_credit_applied: consultCreditApplied,
        escrow_context: escrowContext,
        status_key: tx.status,
        status_label: resolveTxStatusLabel(tx.status, booking?.status),
      };
    });

    // Read-only PAID Online Tech Consult records from service_requests.ai_triage_json.online_consult
    const consultRows: typeof escrowRows = [];
    for (const req of reqMap.values()) {
      const triage = req.ai_triage_json as Record<string, unknown> | null;
      const oc =
        triage &&
        typeof triage.online_consult === "object" &&
        triage.online_consult !== null &&
        !Array.isArray(triage.online_consult)
          ? (triage.online_consult as Record<string, unknown>)
          : null;
      if (!oc || oc.payment_status !== "PAID") continue;

      const rawOrderId =
        typeof oc.order_id === "string" && oc.order_id.trim()
          ? oc.order_id.trim()
          : typeof oc.gateway_order_id === "string" && oc.gateway_order_id.trim()
            ? oc.gateway_order_id.trim()
            : "";
      const orderCode = rawOrderId.startsWith("TM-CONS-")
        ? rawOrderId
        : `TM-CONS-${req.id.slice(0, 6).toUpperCase()}`;
      const homeownerName =
        (req.homeowner_id && profileMap.get(req.homeowner_id)) || "Homeowner";

      const assignedTechId =
        typeof oc.assigned_technician_id === "string"
          ? oc.assigned_technician_id
          : typeof oc.technician_id === "string"
            ? oc.technician_id
            : "";
      const assignedTechUserId = assignedTechId
        ? techUserMap.get(assignedTechId)
        : undefined;
      const technicianName =
        (typeof oc.assigned_technician_name === "string" &&
          oc.assigned_technician_name.trim()) ||
        (typeof oc.technician_name === "string" && oc.technician_name.trim()) ||
        (assignedTechUserId && profileMap.get(assignedTechUserId)) ||
        "Online Tech Consultant";

      const rawAmount = Number(oc.fee_idr ?? oc.amount ?? 15000);
      const amount =
        Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 15000;
      const createdAt =
        (typeof oc.paid_at === "string" && oc.paid_at) ||
        (typeof oc.updated_at === "string" && oc.updated_at) ||
        (typeof oc.created_at === "string" && oc.created_at) ||
        req.created_at ||
        new Date().toISOString();

      consultRows.push({
        id: `consult-${req.id}`,
        booking_id: req.id,
        order_code: orderCode,
        created_at: createdAt,
        homeowner_name: homeownerName,
        technician_name: technicianName,
        stage_key: "ONLINE_CONSULT",
        stage_label: "Online Tech Consultant",
        payment_method: formatMethodLabel(
          typeof oc.payment_method === "string" ? oc.payment_method : "QRIS"
        ),
        amount,
        consult_credit_applied: false,
        escrow_context: "released",
        status_key: "PAID_OUT",
        status_label: "Paid",
      });
    }

    const allRows = [...escrowRows, ...consultRows].sort(
      (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
    );

    // Compute live KPI metrics across platform
    const demoStore = getAdminDemoStore();
    const realPendingTechs = (
      (techRows ?? []) as Array<{
        is_verified?: boolean;
        verification_profile?: { verification_status?: string } | null;
      }>
    ).filter(
      (t) =>
        !t.is_verified &&
        t.verification_profile?.verification_status !== "REJECTED"
    ).length;
    const pendingVerifications =
      realPendingTechs > 0
        ? realPendingTechs
        : demoStore.sampleApplicant.verification_status === "PENDING_REVIEW"
          ? 1
          : 0;

    const realActiveDisputes = ((bookingRows ?? []) as Booking[]).filter(
      (b) => b.status === "DISPUTED" || b.status === "UNDER_CS_REVIEW"
    ).length;
    const activeDisputes =
      realActiveDisputes > 0
        ? realActiveDisputes
        : demoStore.sampleDispute.status === "DISPUTED"
          ? 1
          : 0;

    const heldInEscrowIdr = typedTxs
      .filter((tx) => tx.status === "HELD_IN_ESCROW" || tx.status === "DISPUTED")
      .reduce((sum, tx) => sum + Number(tx.amount ?? 0), 0);

    const filtered = allRows.filter((row) => {
      if (statusFilter === "held" && row.status_key !== "HELD_IN_ESCROW") {
        return false;
      }
      if (statusFilter === "paid_out" && row.status_key !== "PAID_OUT") {
        return false;
      }
      if (statusFilter === "disputed" && row.status_key !== "DISPUTED") {
        return false;
      }
      if (statusFilter === "refunded" && row.status_key !== "REFUNDED") {
        return false;
      }
      if (query) {
        const hay =
          `${row.order_code} ${row.booking_id} ${row.homeowner_name} ${row.technician_name}`.toLowerCase();
        return hay.includes(query);
      }
      return true;
    });

    return apiOk(
      {
        transactions: filtered,
        kpis: {
          pending_verifications: pendingVerifications,
          active_disputes: activeDisputes,
          held_in_escrow_idr: heldInEscrowIdr,
        },
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to load admin transactions.";
    return apiError(message, "ADMIN_TX_FAILED", 500);
  }
}
