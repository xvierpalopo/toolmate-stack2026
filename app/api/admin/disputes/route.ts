import { randomUUID } from "node:crypto";
import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  parseJsonBody,
} from "@/lib/supabase";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  getAdminDemoStore,
  type AdminDisputeItem,
} from "@/lib/adminDemoStore";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import { hasRealHandoverReport } from "@/lib/bookingRoutes";
import { appendAuditLog, isMissingColumnError } from "@/lib/escrowSync";
import { listChatMessages } from "@/lib/proChatStore";
import type {
  AdminMediationActor,
  AdminMediationRecord,
  Booking,
  BookingStatus,
  DisputeOrigin,
  EscrowTransaction,
  IssueReportRecord,
  OrderChatMessage,
  ServiceRequest,
} from "@/types/database";

const TERMINAL_DISPUTE_STATUSES: readonly BookingStatus[] = [
  "REFUNDED",
  "COMPLETED",
  "HANDOVER_COMPLETED",
  "CANCELLED",
];

function normalizeOrderChat(
  booking: Booking,
  storeMsgs: Array<{
    id: string;
    booking_id: string | null;
    sender_role: string;
    sender_name: string;
    content: string;
    created_at: string;
  }>
): OrderChatMessage[] {
  const fromJsonb: OrderChatMessage[] = Array.isArray(
    booking.issue_report?.order_chat
  )
    ? booking.issue_report.order_chat
    : [];
  const fromStore: OrderChatMessage[] = storeMsgs.map((m) => ({
    id: m.id,
    booking_id: m.booking_id || booking.id,
    sender_role:
      m.sender_role === "technician"
        ? "technician"
        : m.sender_role === "admin"
          ? "admin"
          : "homeowner",
    sender_name: m.sender_name,
    message: m.content,
    created_at: m.created_at,
  }));

  const seen = new Set<string>();
  const out: OrderChatMessage[] = [];
  for (const item of [...fromJsonb, ...fromStore]) {
    const key = `${item.sender_role}|${item.message}|${(item.created_at || "").slice(0, 19)}`;
    if (seen.has(item.id) || seen.has(key)) continue;
    seen.add(item.id);
    seen.add(key);
    out.push(item);
  }
  return out.sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  );
}

export async function GET(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  try {
    const url = new URL(request.url);
    const filterRaw = (url.searchParams.get("filter") || "active").toLowerCase();
    const filter: "active" | "resolved" | "all" =
      filterRaw === "resolved" || filterRaw === "all" ? filterRaw : "active";

    const admin = createSupabaseAdmin();
    const [
      { data: bookingRows, error: bErr },
      { data: txRows },
      { data: reqRows },
      { data: techRows },
      { data: profileRows },
    ] = await Promise.all([
      admin.from("bookings").select("*").order("updated_at", { ascending: false }),
      admin.from("escrow_transactions").select("*"),
      admin.from("service_requests").select("*"),
      admin.from("technicians").select("id, user_id, specialty, area"),
      admin.from("profiles").select("id, full_name"),
    ]);

    if (bErr) {
      return apiError(
        "Failed to load disputes.",
        "ADMIN_DISPUTES_QUERY_FAILED",
        500
      );
    }

    const reqMap = new Map<string, ServiceRequest>();
    for (const r of (reqRows ?? []) as ServiceRequest[]) {
      reqMap.set(String(r.id), r);
    }
    const techMap = new Map<
      string,
      { id: string; user_id: string; specialty?: string; area?: string }
    >();
    for (const t of (techRows ?? []) as Array<{
      id: string;
      user_id: string;
      specialty?: string;
      area?: string;
    }>) {
      techMap.set(String(t.id), t);
    }
    const profileMap = new Map<string, string>();
    for (const p of (profileRows ?? []) as Array<{
      id: string;
      full_name: string;
    }>) {
      profileMap.set(String(p.id), p.full_name);
    }
    const txByBooking = new Map<string, EscrowTransaction[]>();
    for (const tx of (txRows ?? []) as EscrowTransaction[]) {
      const list = txByBooking.get(tx.booking_id) ?? [];
      list.push(tx);
      txByBooking.set(tx.booking_id, list);
    }

    const relevantBookings = ((bookingRows ?? []) as Booking[]).filter((b) => {
      const isDisputedStatus =
        b.status === "DISPUTED" || b.status === "UNDER_CS_REVIEW";
      const hasDisputeHistory = Boolean(
        b.issue_report?.reason || b.issue_report?.admin_mediation
      );
      return isDisputedStatus || hasDisputeHistory;
    });

    const dbDisputes: AdminDisputeItem[] = await Promise.all(
      relevantBookings.map(async (b) => {
        const req = reqMap.get(b.request_id) ?? null;
        const tech = techMap.get(b.technician_id) ?? null;
        const txs = txByBooking.get(b.id) ?? [];
        const homeownerName =
          (req?.homeowner_id && profileMap.get(req.homeowner_id)) || "Rani";
        const techName =
          (tech?.user_id && profileMap.get(tech.user_id)) || "Technician";

        const handoverTx = txs.find((tx) =>
          hasRealHandoverReport(tx.diagnostic_handover_report)
        );
        const frozenAmount = txs
          .filter(
            (tx) =>
              tx.status === "DISPUTED" ||
              tx.status === "HELD_IN_ESCROW" ||
              tx.status === "PAID_OUT" ||
              tx.status === "REFUNDED"
          )
          .reduce((sum, tx) => sum + Number(tx.amount ?? 0), 0);

        const { messages: storeMsgs } = await listChatMessages(
          admin,
          `booking:${b.id}`
        ).catch(() => ({ messages: [] }));

        return {
          booking_id: b.id,
          order_code: `TM-${b.id.slice(0, 6).toUpperCase()}`,
          status: b.status,
          created_at: b.created_at,
          updated_at: b.updated_at || b.created_at,
          homeowner: {
            name: homeownerName,
            area: b.masked_area || "Kukusan, Depok",
            issue_photo_url: req?.photo_url || "/demo/ac-leaking.jpg",
            issue_summary:
              req?.ai_triage_json?.issue_summary ||
              req?.description ||
              "Home Repair Issue",
            safety_alert: req?.ai_triage_json?.safety_alert ?? null,
            complaint_category: b.issue_report?.category || "Order Issue",
            complaint_reason:
              b.issue_report?.reason || "Dispute opened for review.",
            evidence_photo_url: b.issue_report?.photo_url ?? null,
            frozen_amount_idr: frozenAmount || Number(b.total_quote ?? 35000),
          },
          technician: {
            id: b.technician_id,
            name: techName,
            specialty: tech?.specialty || "Verified Specialist",
            avatar_url: resolveTechnicianAvatarUrl(b.technician_id) ?? null,
            quote_items: Array.isArray(b.quote_items) ? b.quote_items : [],
            total_quote: Number(b.total_quote ?? 0),
            completion_photo_url: b.completion_photo_url ?? null,
            handover_report: handoverTx?.diagnostic_handover_report
              ? {
                  photo_url: handoverTx.diagnostic_handover_report.photo_url,
                  root_cause: handoverTx.diagnostic_handover_report.root_cause,
                  recommended_parts:
                    handoverTx.diagnostic_handover_report.recommended_parts,
                  checked_components:
                    handoverTx.diagnostic_handover_report.checked_components,
                  safety_notes:
                    handoverTx.diagnostic_handover_report.safety_notes,
                  submitted_at:
                    handoverTx.diagnostic_handover_report.submitted_at,
                }
              : null,
            clarification: b.issue_report?.technician_clarification ?? null,
            clarification_at:
              b.issue_report?.technician_clarification_at ?? null,
          },
          order_chat: normalizeOrderChat(b, storeMsgs),
          admin_mediation: b.issue_report?.admin_mediation ?? null,
        };
      })
    );

    const demoStore = getAdminDemoStore();
    const hasActiveReal = dbDisputes.some(
      (d) => d.status === "DISPUTED" || d.status === "UNDER_CS_REVIEW"
    );
    const allDisputes =
      !hasActiveReal || demoStore.sampleDispute.admin_mediation
        ? [...dbDisputes, demoStore.sampleDispute]
        : dbDisputes;

    const isActiveDispute = (d: AdminDisputeItem) =>
      d.status === "DISPUTED" || d.status === "UNDER_CS_REVIEW";

    const counts = {
      active: allDisputes.filter(isActiveDispute).length,
      resolved: allDisputes.filter((d) => !isActiveDispute(d)).length,
      all: allDisputes.length,
    };

    const filtered = allDisputes.filter((d) => {
      if (filter === "active") return isActiveDispute(d);
      if (filter === "resolved") return !isActiveDispute(d);
      return true;
    });

    return apiOk({ disputes: filtered, counts }, 200);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load disputes.";
    return apiError(message, "ADMIN_DISPUTES_FAILED", 500);
  }
}

export async function POST(request: Request) {
  const auth = requireAdminAuth(request);
  if (auth.response) return auth.response;

  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const bookingId =
      typeof body.booking_id === "string" ? body.booking_id.trim() : "";
    const action = typeof body.action === "string" ? body.action.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 600) : "";

    if (!bookingId) {
      return apiError("booking_id is required.", "MISSING_BOOKING_ID", 400);
    }
    if (
      action !== "send_note" &&
      action !== "release_to_technician" &&
      action !== "refund_to_homeowner"
    ) {
      return apiError(
        "action must be 'send_note', 'release_to_technician', or 'refund_to_homeowner'.",
        "INVALID_ACTION",
        400
      );
    }
    if (action === "send_note" && note.length < 3) {
      return apiError(
        "Enter a mediation note (at least 3 characters).",
        "MISSING_NOTE",
        400
      );
    }

    const nowIso = new Date().toISOString();
    const adminSession = auth.session;
    const actorInfo: AdminMediationActor = {
      name: adminSession.name || "ToolMate Admin",
      email: adminSession.email,
    };
    const demoStore = getAdminDemoStore();

    // Handle sample demo dispute
    if (bookingId === demoStore.sampleDispute.booking_id) {
      if (
        TERMINAL_DISPUTE_STATUSES.includes(
          demoStore.sampleDispute.status as BookingStatus
        )
      ) {
        return apiError(
          "This dispute has already been resolved.",
          "ALREADY_RESOLVED",
          409
        );
      }

      const prevMed: AdminMediationRecord = demoStore.sampleDispute
        .admin_mediation ?? { notes: [], updated_at: nowIso };
      const msgText =
        note ||
        (action === "release_to_technician"
          ? "Dispute resolved: escrow released to technician after evidence review."
          : "Dispute resolved: escrow refunded to homeowner after evidence review.");

      const newChatMsg: OrderChatMessage = {
        id: randomUUID(),
        booking_id: bookingId,
        sender_role: "admin",
        sender_name: actorInfo.name,
        message: msgText,
        created_at: nowIso,
      };
      const nextNotes = [
        ...prevMed.notes,
        {
          id: newChatMsg.id,
          sender_name: actorInfo.name,
          message: msgText,
          sent_by: actorInfo,
          created_at: nowIso,
        },
      ];

      demoStore.sampleDispute = {
        ...demoStore.sampleDispute,
        status:
          action === "release_to_technician"
            ? "COMPLETED"
            : action === "refund_to_homeowner"
              ? "REFUNDED"
              : demoStore.sampleDispute.status,
        updated_at: nowIso,
        order_chat: [...demoStore.sampleDispute.order_chat, newChatMsg],
        admin_mediation: {
          ...prevMed,
          notes: nextNotes,
          ...(action === "release_to_technician"
            ? {
                decision: "RELEASED_TO_TECHNICIAN",
                decision_note: msgText,
                decided_at: nowIso,
                resolved_by: actorInfo,
                resolved_at: nowIso,
                origin: "completion" as DisputeOrigin,
              }
            : action === "refund_to_homeowner"
              ? {
                  decision: "REFUNDED_TO_HOMEOWNER",
                  decision_note: msgText,
                  decided_at: nowIso,
                  resolved_by: actorInfo,
                  resolved_at: nowIso,
                  origin: "completion" as DisputeOrigin,
                }
              : {}),
          updated_at: nowIso,
        },
      };

      return apiOk({ dispute: demoStore.sampleDispute }, 200);
    }

    const admin = createSupabaseAdmin();
    const [{ data: bookingRow, error: bErr }, { data: txRows }] =
      await Promise.all([
        admin.from("bookings").select("*").eq("id", bookingId).maybeSingle(),
        admin
          .from("escrow_transactions")
          .select("*")
          .eq("booking_id", bookingId),
      ]);

    if (bErr) {
      return apiError("Failed to load booking.", "DB_QUERY_FAILED", 500);
    }
    if (!bookingRow) {
      return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
    }

    const booking = bookingRow as Booking;
    if (TERMINAL_DISPUTE_STATUSES.includes(booking.status)) {
      return apiError(
        "This dispute has already been resolved.",
        "ALREADY_RESOLVED",
        409
      );
    }

    const transactions = (txRows ?? []) as EscrowTransaction[];
    const existingIssue = (booking.issue_report ?? {
      reason: "Order dispute under admin review",
      reported_at: nowIso,
    }) as IssueReportRecord;
    const prevMediation: AdminMediationRecord = existingIssue.admin_mediation ?? {
      notes: [],
      updated_at: nowIso,
    };
    const existingThread: OrderChatMessage[] = Array.isArray(
      existingIssue.order_chat
    )
      ? existingIssue.order_chat
      : [];

    const officialMessage =
      note ||
      (action === "release_to_technician"
        ? "Admin Mediation Decision: Escrow funds released to technician based on verified proof."
        : "Admin Mediation Decision: Escrow funds refunded to homeowner based on evidence review.");

    const adminChatMsg: OrderChatMessage = {
      id: randomUUID(),
      booking_id: booking.id,
      sender_role: "admin",
      sender_name: actorInfo.name,
      message: officialMessage,
      created_at: nowIso,
    };

    const explicitOrigin = existingIssue.dispute_origin ?? null;
    let origin: DisputeOrigin;
    if (
      explicitOrigin === "quote" ||
      explicitOrigin === "handover" ||
      explicitOrigin === "completion"
    ) {
      origin = explicitOrigin;
    } else if (existingIssue.previous_status === "QUOTE_SENT") {
      origin = "quote";
    } else if (existingIssue.previous_status === "HANDOVER_REVIEW") {
      origin = "handover";
    } else if (existingIssue.previous_status === "PENDING_CONFIRMATION") {
      origin = "completion";
    } else {
      const hasRepairEscrow = transactions.some(
        (tx) =>
          tx.stage === "REPAIR_BALANCE" &&
          (tx.status === "DISPUTED" || tx.status === "HELD_IN_ESCROW")
      );
      if (hasRepairEscrow) {
        origin = "completion";
      } else if (
        transactions.some((tx) =>
          hasRealHandoverReport(tx.diagnostic_handover_report)
        )
      ) {
        origin = "handover";
      } else {
        origin = "quote";
      }
    }

    const nextMediation: AdminMediationRecord = {
      ...prevMediation,
      notes: [
        ...prevMediation.notes,
        {
          id: adminChatMsg.id,
          sender_name: actorInfo.name,
          message: officialMessage,
          sent_by: actorInfo,
          created_at: nowIso,
        },
      ],
      ...(action === "release_to_technician"
        ? {
            decision: "RELEASED_TO_TECHNICIAN",
            decision_note: officialMessage,
            decided_at: nowIso,
            resolved_by: actorInfo,
            resolved_at: nowIso,
            origin,
          }
        : action === "refund_to_homeowner"
          ? {
              decision: "REFUNDED_TO_HOMEOWNER",
              decision_note: officialMessage,
              decided_at: nowIso,
              resolved_by: actorInfo,
              resolved_at: nowIso,
              origin,
            }
          : {}),
      updated_at: nowIso,
    };

    // Preserve ALL existing issue_report fields (category, reason, clarification, order_chat, previous_status, dispute_origin)
    const nextIssueReport: IssueReportRecord = {
      ...existingIssue,
      order_chat: [...existingThread, adminChatMsg].slice(-100),
      admin_mediation: nextMediation,
    };

    if (action === "send_note") {
      const { data: updatedBooking, error: upErr } = await admin
        .from("bookings")
        .update({
          issue_report: nextIssueReport,
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .select("*")
        .single();

      if (upErr || !updatedBooking) {
        return apiError(
          "Failed to save admin mediation note.",
          "MEDIATION_NOTE_FAILED",
          500
        );
      }

      return apiOk(
        {
          booking: updatedBooking as Booking,
          message: adminChatMsg,
          admin_mediation: nextMediation,
        },
        200
      );
    }

    // Resolve escrow transactions non-destructively (never touch diagnostic_handover_report!)
    const targetEscrowStatus =
      action === "release_to_technician" ? "PAID_OUT" : "REFUNDED";
    const auditEventName =
      action === "release_to_technician"
        ? "admin_release_to_technician"
        : "admin_refund_to_homeowner";

    const updatedTxs: EscrowTransaction[] = [];
    for (const tx of transactions) {
      if (tx.status !== "DISPUTED" && tx.status !== "HELD_IN_ESCROW") {
        continue;
      }
      if (
        action === "release_to_technician" &&
        origin !== "completion" &&
        tx.stage !== "INSPECTION_FEE"
      ) {
        continue;
      }
      const nextLog = appendAuditLog(tx.webhook_event_log, {
        event: auditEventName,
        actor_role: "admin",
        timestamp: nowIso,
        amount: tx.amount,
        stage: tx.stage,
        note: officialMessage,
      });

      let res = await admin
        .from("escrow_transactions")
        .update({
          status: targetEscrowStatus,
          actor_role: "admin",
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
            status: targetEscrowStatus,
            updated_at: nowIso,
          })
          .eq("id", tx.id)
          .select("*")
          .maybeSingle();
      }
      if (res.data) {
        updatedTxs.push(res.data as EscrowTransaction);
      }
    }

    const desiredBookingStatus: BookingStatus =
      action === "release_to_technician"
        ? origin === "completion"
          ? "COMPLETED"
          : "HANDOVER_COMPLETED"
        : "REFUNDED";

    let bookingRes = await admin
      .from("bookings")
      .update({
        status: desiredBookingStatus,
        issue_report: nextIssueReport,
        updated_at: nowIso,
      })
      .eq("id", booking.id)
      .select("*")
      .single();

    // Fallback to CANCELLED only if target DB has not run migration_v6 for REFUNDED check constraint
    if (bookingRes.error && desiredBookingStatus === "REFUNDED") {
      bookingRes = await admin
        .from("bookings")
        .update({
          status: "CANCELLED",
          issue_report: nextIssueReport,
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .select("*")
        .single();
    }

    if (bookingRes.error || !bookingRes.data) {
      return apiError(
        bookingRes.error?.message || "Failed to finalize dispute resolution.",
        "DISPUTE_RESOLVE_FAILED",
        500
      );
    }

    // Unlock technician slot on terminal resolution
    await admin
      .from("availability_slots")
      .update({ is_locked: false })
      .eq("id", booking.slot_id);

    return apiOk(
      {
        booking: bookingRes.data as Booking,
        transactions: updatedTxs,
        admin_mediation: nextMediation,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process admin mediation.";
    return apiError(message, "ADMIN_MEDIATION_FAILED", 500);
  }
}
