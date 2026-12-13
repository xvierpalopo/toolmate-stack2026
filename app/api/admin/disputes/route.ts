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
import {
  DEMO_HOMEOWNER_AVATAR,
  resolveTechnicianAvatarUrl,
} from "@/lib/avatars";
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

type DisputeChatChannel = "order" | "support_homeowner" | "support_technician";

interface ExtendedOrderChatMessage extends OrderChatMessage {
  channel?: DisputeChatChannel;
  content?: string;
  sender_email?: string | null;
  image_url?: string | null;
}

interface AdminHazardFlagSummary {
  id: string;
  flag_type: "ai_false_negative" | "homeowner_override";
  label: "AI False Negative Flag" | "Homeowner Safety Override";
  source: "technician_booking" | "technician_consult" | "homeowner_override";
  order_code: string;
  booking_id?: string | null;
  request_id?: string | null;
  category: string;
  note: string;
  flagged_by_name: string;
  flagged_at: string;
  issue_summary: string;
  homeowner_name: string;
}

function normalizeChannel(raw: unknown): DisputeChatChannel {
  if (raw === "support_homeowner" || raw === "support_technician") {
    return raw;
  }
  return "order";
}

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
): ExtendedOrderChatMessage[] {
  const rawJsonb = Array.isArray(booking.issue_report?.order_chat)
    ? (booking.issue_report.order_chat as unknown as Array<Record<string, unknown>>)
    : [];

  const fromJsonb: ExtendedOrderChatMessage[] = rawJsonb
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const text =
        typeof item.content === "string" && item.content.trim()
          ? item.content
          : typeof item.message === "string"
            ? item.message
            : "";
      const roleRaw = String(item.sender_role ?? "homeowner");
      const senderRole: OrderChatMessage["sender_role"] =
        roleRaw === "technician"
          ? "technician"
          : roleRaw === "admin"
            ? "admin"
            : "homeowner";
      const img =
        typeof item.image_url === "string" && item.image_url.trim()
          ? item.image_url.trim()
          : typeof item.photo_url === "string" && item.photo_url.trim()
            ? item.photo_url.trim()
            : null;
      return {
        id: typeof item.id === "string" && item.id ? item.id : randomUUID(),
        booking_id:
          typeof item.booking_id === "string" && item.booking_id
            ? item.booking_id
            : booking.id,
        channel: normalizeChannel(item.channel),
        sender_role: senderRole,
        sender_name:
          typeof item.sender_name === "string" && item.sender_name.trim()
            ? item.sender_name.trim()
            : senderRole === "admin"
              ? "ToolMate Admin"
              : senderRole === "technician"
                ? "Technician"
                : "Homeowner",
        ...(typeof item.sender_email === "string" && item.sender_email.trim()
          ? { sender_email: item.sender_email.trim() }
          : {}),
        message: text,
        content: text,
        photo_url: img,
        image_url: img,
        created_at:
          typeof item.created_at === "string" && item.created_at
            ? item.created_at
            : new Date().toISOString(),
      };
    });

  const fromStore: ExtendedOrderChatMessage[] = storeMsgs.map((m) => ({
    id: m.id,
    booking_id: m.booking_id || booking.id,
    channel: "order",
    sender_role:
      m.sender_role === "technician"
        ? "technician"
        : m.sender_role === "admin"
          ? "admin"
          : "homeowner",
    sender_name: m.sender_name,
    message: m.content,
    content: m.content,
    created_at: m.created_at,
  }));

  const seen = new Set<string>();
  const out: ExtendedOrderChatMessage[] = [];
  for (const item of [...fromJsonb, ...fromStore]) {
    const ch = item.channel ?? "order";
    const key = `${ch}|${item.sender_role}|${item.message}|${(item.created_at || "").slice(0, 19)}`;
    if (seen.has(item.id) || seen.has(key)) continue;
    seen.add(item.id);
    seen.add(key);
    out.push(item);
  }
  return out.sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  );
}

function resolveBookingDisputeOrigin(
  booking: Booking,
  transactions: EscrowTransaction[]
): DisputeOrigin {
  const issue = booking.issue_report;
  if (
    issue?.dispute_origin === "quote" ||
    issue?.dispute_origin === "handover" ||
    issue?.dispute_origin === "completion"
  ) {
    return issue.dispute_origin;
  }
  if (issue?.previous_status === "QUOTE_SENT") return "quote";
  if (issue?.previous_status === "HANDOVER_REVIEW") return "handover";
  if (issue?.previous_status === "PENDING_CONFIRMATION") return "completion";
  const hasRepairEscrow = transactions.some(
    (tx) =>
      tx.stage === "REPAIR_BALANCE" &&
      (tx.status === "DISPUTED" || tx.status === "HELD_IN_ESCROW")
  );
  if (hasRepairEscrow) return "completion";
  if (transactions.some((tx) => hasRealHandoverReport(tx.diagnostic_handover_report))) {
    return "handover";
  }
  return "quote";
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
          (req?.homeowner_id && profileMap.get(req.homeowner_id)) || "Homeowner";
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

        const homeownerAvatar =
          homeownerName.toLowerCase().includes("rani")
            ? DEMO_HOMEOWNER_AVATAR
            : null;
        const disputeOrigin = resolveBookingDisputeOrigin(b, txs);

        return {
          booking_id: b.id,
          order_code: `TM-${b.id.slice(0, 6).toUpperCase()}`,
          status: b.status,
          dispute_origin: disputeOrigin,
          created_at: b.created_at,
          updated_at: b.updated_at || b.created_at,
          homeowner: {
            name: homeownerName,
            avatar_url: homeownerAvatar,
            area: b.masked_area || "Service Area",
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

    // Collect concise safety hazard flags across bookings & service_requests (safe when empty)
    const hazardFlags: AdminHazardFlagSummary[] = [];

    for (const b of (bookingRows ?? []) as Booking[]) {
      const issueRec = b.issue_report as Record<string, unknown> | null | undefined;
      const hf =
        issueRec &&
        typeof issueRec.hazard_flag === "object" &&
        issueRec.hazard_flag !== null &&
        !Array.isArray(issueRec.hazard_flag)
          ? (issueRec.hazard_flag as Record<string, unknown>)
          : null;
      if (hf && hf.flagged === true) {
        const req = reqMap.get(b.request_id) ?? null;
        const homeownerName =
          (req?.homeowner_id && profileMap.get(req.homeowner_id)) || "Homeowner";
        hazardFlags.push({
          id: `booking:${b.id}`,
          flag_type: "ai_false_negative",
          label: "AI False Negative Flag",
          source: "technician_booking",
          order_code: `TM-${b.id.slice(0, 6).toUpperCase()}`,
          booking_id: b.id,
          request_id: b.request_id,
          category:
            typeof hf.category === "string" && hf.category.trim()
              ? hf.category.trim()
              : "On-site Safety Hazard",
          note:
            typeof hf.stabilization_note === "string" &&
            hf.stabilization_note.trim()
              ? hf.stabilization_note.trim()
              : "Technician flagged an unpredicted safety hazard on site.",
          flagged_by_name:
            typeof hf.flagged_by_name === "string" && hf.flagged_by_name.trim()
              ? hf.flagged_by_name.trim()
              : "Technician",
          flagged_at:
            typeof hf.flagged_at === "string" && hf.flagged_at
              ? hf.flagged_at
              : b.updated_at || b.created_at,
          issue_summary:
            req?.ai_triage_json?.issue_summary ||
            req?.description ||
            "Home Repair Issue",
          homeowner_name: homeownerName,
        });
      }
    }

    for (const r of (reqRows ?? []) as ServiceRequest[]) {
      const triage = r.ai_triage_json as Record<string, unknown> | null | undefined;
      if (!triage || typeof triage !== "object") continue;
      const homeownerName =
        (r.homeowner_id && profileMap.get(r.homeowner_id)) || "Homeowner";
      const issueSummary =
        (typeof triage.issue_summary === "string" && triage.issue_summary.trim()) ||
        r.description ||
        "Home Repair Issue";

      const oc =
        typeof triage.online_consult === "object" &&
        triage.online_consult !== null &&
        !Array.isArray(triage.online_consult)
          ? (triage.online_consult as Record<string, unknown>)
          : null;
      const ocHf =
        oc &&
        typeof oc.hazard_flag === "object" &&
        oc.hazard_flag !== null &&
        !Array.isArray(oc.hazard_flag)
          ? (oc.hazard_flag as Record<string, unknown>)
          : null;
      if (ocHf && ocHf.flagged === true) {
        const rawOrderId =
          typeof oc?.order_id === "string" && oc.order_id.trim()
            ? oc.order_id.trim()
            : typeof oc?.gateway_order_id === "string" && oc.gateway_order_id.trim()
              ? oc.gateway_order_id.trim()
              : "";
        const orderCode = rawOrderId.startsWith("TM-CONS-")
          ? rawOrderId
          : `TM-CONS-${r.id.slice(0, 6).toUpperCase()}`;
        hazardFlags.push({
          id: `consult:${r.id}`,
          flag_type: "ai_false_negative",
          label: "AI False Negative Flag",
          source: "technician_consult",
          order_code: orderCode,
          request_id: r.id,
          category:
            typeof ocHf.category === "string" && ocHf.category.trim()
              ? ocHf.category.trim()
              : "Online Consult Hazard",
          note:
            typeof ocHf.stabilization_note === "string" &&
            ocHf.stabilization_note.trim()
              ? ocHf.stabilization_note.trim()
              : "Online Tech Consultant escalated this case to an on-site inspection for safety.",
          flagged_by_name:
            typeof ocHf.flagged_by_name === "string" &&
            ocHf.flagged_by_name.trim()
              ? ocHf.flagged_by_name.trim()
              : "Online Tech Consultant",
          flagged_at:
            typeof ocHf.flagged_at === "string" && ocHf.flagged_at
              ? ocHf.flagged_at
              : r.created_at,
          issue_summary: issueSummary,
          homeowner_name: homeownerName,
        });
      }

      const userHf =
        typeof triage.user_hazard_flag === "object" &&
        triage.user_hazard_flag !== null &&
        !Array.isArray(triage.user_hazard_flag)
          ? (triage.user_hazard_flag as Record<string, unknown>)
          : null;
      if (userHf && userHf.flagged === true) {
        hazardFlags.push({
          id: `override:${r.id}`,
          flag_type: "homeowner_override",
          label: "Homeowner Safety Override",
          source: "homeowner_override",
          order_code: `SR-${r.id.slice(0, 6).toUpperCase()}`,
          request_id: r.id,
          category:
            typeof triage.trade_category === "string" && triage.trade_category.trim()
              ? triage.trade_category.trim().toUpperCase()
              : "Safety Override",
          note:
            typeof userHf.reason === "string" && userHf.reason.trim()
              ? userHf.reason.trim()
              : "Homeowner manually flagged a safety hazard.",
          flagged_by_name:
            typeof userHf.flagged_by_name === "string" &&
            userHf.flagged_by_name.trim()
              ? userHf.flagged_by_name.trim()
              : homeownerName,
          flagged_at:
            typeof userHf.flagged_at === "string" && userHf.flagged_at
              ? userHf.flagged_at
              : r.created_at,
          issue_summary: issueSummary,
          homeowner_name: homeownerName,
        });
      }
    }

    hazardFlags.sort(
      (a, b) => Date.parse(b.flagged_at) - Date.parse(a.flagged_at)
    );

    return apiOk({ disputes: filtered, counts, hazard_flags: hazardFlags }, 200);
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
    const rawChannel =
      typeof body.channel === "string" ? body.channel.trim() : "";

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
    if (rawChannel === "order") {
      return apiError(
        "Order chat between homeowner and technician is read-only for Admin.",
        "ORDER_CHAT_READ_ONLY",
        403
      );
    }
    if (
      rawChannel &&
      rawChannel !== "support_homeowner" &&
      rawChannel !== "support_technician"
    ) {
      return apiError(
        "channel must be 'support_homeowner' or 'support_technician'.",
        "INVALID_CHANNEL",
        400
      );
    }
    const targetChannel: "support_homeowner" | "support_technician" =
      rawChannel === "support_technician"
        ? "support_technician"
        : "support_homeowner";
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

      const newChatMsg: ExtendedOrderChatMessage = {
        id: randomUUID(),
        booking_id: bookingId,
        channel: targetChannel,
        sender_role: "admin",
        sender_name: actorInfo.name,
        sender_email: actorInfo.email,
        message: msgText,
        content: msgText,
        created_at: nowIso,
      };
      const resolutionChannelMsgs: ExtendedOrderChatMessage[] =
        action === "send_note"
          ? [newChatMsg]
          : [
              { ...newChatMsg, channel: "support_homeowner" },
              {
                ...newChatMsg,
                id: randomUUID(),
                channel: "support_technician",
              },
            ];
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
        order_chat: [...demoStore.sampleDispute.order_chat, ...resolutionChannelMsgs],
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
    if (booking.status !== "DISPUTED" && booking.status !== "UNDER_CS_REVIEW") {
      return apiError(
        "Dispute mediation is only available for orders under active dispute review.",
        "NOT_DISPUTED",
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

    const adminChatMsg: ExtendedOrderChatMessage = {
      id: randomUUID(),
      booking_id: booking.id,
      channel: targetChannel,
      sender_role: "admin",
      sender_name: actorInfo.name,
      sender_email: actorInfo.email,
      message: officialMessage,
      content: officialMessage,
      created_at: nowIso,
    };

    const appendedMsgs: ExtendedOrderChatMessage[] =
      action === "send_note"
        ? [adminChatMsg]
        : [
            { ...adminChatMsg, channel: "support_homeowner" },
            {
              ...adminChatMsg,
              id: randomUUID(),
              channel: "support_technician",
            },
          ];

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

    const nextMediation: AdminMediationRecord & {
      mediation_by?: AdminMediationActor;
      mediation_at?: string;
    } = {
      ...prevMediation,
      mediation_by: actorInfo,
      mediation_at: nowIso,
      notes: [
        ...prevMediation.notes,
        {
          id: adminChatMsg.id,
          channel: action === "send_note" ? targetChannel : "all",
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

    // Preserve ALL existing issue_report fields (category, reason, clarification, order_chat, previous_status, dispute_origin, hazard_flag)
    const nextIssueReport: IssueReportRecord = {
      ...existingIssue,
      order_chat: [...existingThread, ...appendedMsgs].slice(-100),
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
