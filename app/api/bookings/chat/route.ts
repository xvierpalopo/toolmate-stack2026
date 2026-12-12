import { randomUUID } from "node:crypto";
import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import { requireAdminAuth } from "@/lib/adminAuth";
import { sanitizeChatMessage } from "@/lib/consultSafety";
import { appendChatMessage, listChatMessages } from "@/lib/proChatStore";
import type {
  Booking,
  BookingChatMessage,
  IssueReportRecord,
  OrderChatMessage,
} from "@/types/database";

const VALID_ORDER_CHAT_ROLES = ["homeowner", "technician", "admin"] as const;
type OrderChatRole = (typeof VALID_ORDER_CHAT_ROLES)[number];

const ACTIVE_ORDER_CHAT_STATUSES = new Set([
  "ACCEPTED",
  "QUOTE_SENT",
  "IN_PROGRESS",
  "DECLINED_PENDING_REPORT",
  "HANDOVER_REVIEW",
  "PENDING_CONFIRMATION",
  "DISPUTED",
]);

const READ_ONLY_ORDER_CHAT_STATUSES = new Set([
  "COMPLETED",
  "HANDOVER_COMPLETED",
  "REFUNDED",
  "CANCELLED",
  "UNDER_CS_REVIEW",
]);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Timed out")), ms)
    ),
  ]);
}

function normalizeJsonbOrderChat(booking: Booking): OrderChatMessage[] {
  const raw = booking.issue_report?.order_chat;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is OrderChatMessage =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            typeof item.message === "string"
        )
    )
    .map((item) => ({
      id: item.id,
      booking_id: item.booking_id || booking.id,
      sender_role:
        item.sender_role === "technician" || item.sender_role === "admin"
          ? item.sender_role
          : "homeowner",
      sender_name: item.sender_name || "Participant",
      message: item.message,
      photo_url: item.photo_url ?? null,
      is_quick_chip: Boolean(item.is_quick_chip),
      created_at: item.created_at || new Date().toISOString(),
    }));
}

function toOrderChatMessage(msg: BookingChatMessage, bookingId: string): OrderChatMessage {
  const role: OrderChatRole =
    msg.sender_role === "technician"
      ? "technician"
      : msg.sender_role === "admin"
        ? "admin"
        : "homeowner";
  return {
    id: msg.id,
    booking_id: msg.booking_id || bookingId,
    sender_role: role,
    sender_name: msg.sender_name,
    message: msg.content,
    is_quick_chip: Boolean(msg.is_quick_chip),
    created_at: msg.created_at,
  };
}

function mergeOrderMessages(
  fromStore: OrderChatMessage[],
  fromJsonb: OrderChatMessage[]
): OrderChatMessage[] {
  const seen = new Set<string>();
  const combined: OrderChatMessage[] = [];
  for (const item of [...fromJsonb, ...fromStore]) {
    const dedupKey = `${item.sender_role}|${item.message}|${item.created_at.slice(0, 19)}`;
    if (seen.has(item.id) || seen.has(dedupKey)) continue;
    seen.add(item.id);
    seen.add(dedupKey);
    combined.push(item);
  }
  return combined.sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  );
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const bookingId =
      url.searchParams.get("bookingId")?.trim() ||
      url.searchParams.get("booking_id")?.trim() ||
      "";

    if (!isValidUuid(bookingId)) {
      return apiError(
        "bookingId must be a valid UUID.",
        "INVALID_BOOKING_ID",
        400
      );
    }

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    const { data: bookingRow, error: bookingErr } = await admin
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();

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
        "participant"
      );
      if (forbidden) return forbidden;
    }

    const sessionKey = `booking:${booking.id}`;
    const { messages: storeRaw } = await listChatMessages(admin, sessionKey);
    const storeMessages = storeRaw.map((m) => toOrderChatMessage(m, booking.id));
    const jsonbMessages = normalizeJsonbOrderChat(booking);
    const merged = mergeOrderMessages(storeMessages, jsonbMessages);

    return apiOk(
      {
        booking_id: booking.id,
        booking_status: booking.status,
        read_only: !ACTIVE_ORDER_CHAT_STATUSES.has(booking.status),
        messages: merged,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load order chat.";
    return apiError(message, "ORDER_CHAT_FETCH_FAILED", 500);
  }
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let body: Record<string, unknown> | null = null;
    let uploadedPhotoFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const maybePhoto = formData.get("photo");
      if (maybePhoto instanceof File && maybePhoto.size > 0) {
        uploadedPhotoFile = maybePhoto;
      }
      body = {
        booking_id: formData.get("booking_id")?.toString() || "",
        sender_role: formData.get("sender_role")?.toString() || "",
        sender_name: formData.get("sender_name")?.toString() || "",
        message:
          formData.get("message")?.toString() ||
          formData.get("content")?.toString() ||
          "",
        is_quick_chip: formData.get("is_quick_chip") === "true",
      };
    } else {
      body = await parseJsonBody(request);
    }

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

    const senderRoleRaw =
      typeof body.sender_role === "string" ? body.sender_role.trim() : "";
    if (!(VALID_ORDER_CHAT_ROLES as readonly string[]).includes(senderRoleRaw)) {
      return apiError(
        "sender_role must be 'homeowner', 'technician', or 'admin'.",
        "INVALID_SENDER_ROLE",
        400
      );
    }
    const senderRole = senderRoleRaw as OrderChatRole;

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    let uploadedPhotoUrl: string | null = null;
    if (uploadedPhotoFile) {
      const mime = uploadedPhotoFile.type || "image/jpeg";
      if (!mime.startsWith("image/") || mime.includes("svg")) {
        return apiError(
          "Only JPG, PNG, or WebP photos are supported in order chat.",
          "INVALID_PHOTO",
          400
        );
      }
      if (uploadedPhotoFile.size > 5 * 1024 * 1024) {
        return apiError(
          "Photo must be smaller than 5 MB.",
          "PHOTO_TOO_LARGE",
          400
        );
      }
      const buffer = Buffer.from(await uploadedPhotoFile.arrayBuffer());
      try {
        const ext =
          (uploadedPhotoFile.name.split(".").pop() || "jpg")
            .replace(/[^a-zA-Z0-9]/g, "")
            .slice(0, 6) || "jpg";
        const objectPath = `chat/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadErr } = await withTimeout(
          admin.storage
            .from("issue-photos")
            .upload(objectPath, buffer, { contentType: mime, upsert: false }),
          3500
        );
        if (!uploadErr) {
          const { data: pub } = admin.storage
            .from("issue-photos")
            .getPublicUrl(objectPath);
          if (pub?.publicUrl) {
            uploadedPhotoUrl = pub.publicUrl;
          }
        }
      } catch {
        // Fallback to compact inline data URL
      }
      if (!uploadedPhotoUrl) {
        uploadedPhotoUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      }
    }

    const rawMsg =
      typeof body.message === "string"
        ? body.message.trim()
        : typeof body.content === "string"
          ? body.content.trim()
          : "";

    let finalMessageText = "";
    if (uploadedPhotoUrl) {
      const captionCheck = rawMsg ? sanitizeChatMessage(rawMsg) : null;
      const safeCaption = captionCheck && captionCheck.ok ? captionCheck.text : "";
      finalMessageText = safeCaption
        ? `[photo:${uploadedPhotoUrl}]\n${safeCaption}`
        : `[photo:${uploadedPhotoUrl}]`;
    } else {
      const check = sanitizeChatMessage(rawMsg);
      if (!check.ok) {
        return apiError(check.error, "INVALID_MESSAGE", 400);
      }
      finalMessageText = check.text;
    }

    const { data: bookingRow, error: bookingErr } = await admin
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();

    if (bookingErr) {
      return apiError("Failed to load booking.", "DB_QUERY_FAILED", 500);
    }
    if (!bookingRow) {
      return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
    }

    const booking = bookingRow as Booking;
    let verifiedAdminName: string | null = null;
    if (senderRole === "admin") {
      const adminAuth = requireAdminAuth(request);
      if (adminAuth.response) return adminAuth.response;
      verifiedAdminName = adminAuth.session.name;
    } else if (authUser) {
      const forbidden = await assertBookingParticipant(
        admin,
        booking,
        authUser.id,
        senderRole
      );
      if (forbidden) return forbidden;
    }

    if (!ACTIVE_ORDER_CHAT_STATUSES.has(booking.status)) {
      if (READ_ONLY_ORDER_CHAT_STATUSES.has(booking.status)) {
        return apiError(
          "Order chat is read-only after the booking is closed.",
          "CHAT_READ_ONLY",
          409
        );
      }
      return apiError(
        `Order chat unlocks once the technician accepts the job (current status: ${booking.status}).`,
        "CHAT_UNAVAILABLE",
        409
      );
    }

    const senderName =
      typeof body.sender_name === "string" && body.sender_name.trim()
        ? body.sender_name.trim().slice(0, 60)
        : senderRole === "technician"
          ? "Technician"
          : senderRole === "admin"
            ? verifiedAdminName || "ToolMate Admin"
            : "Homeowner";

    const isQuickChip = Boolean(body.is_quick_chip);
    const nowIso = new Date().toISOString();
    const sessionKey = `booking:${booking.id}`;

    // 1. Write non-admin messages to booking_messages / memory store so /api/chat stays synced.
    // Admin messages stay in bookings.issue_report.order_chat JSONB (SQL v7 constraint omits 'admin').
    let savedMsgId: string = randomUUID();
    let savedCreatedAt: string = nowIso;
    if (senderRole !== "admin") {
      try {
        const { message: appended } = await appendChatMessage(admin, {
          booking_id: booking.id,
          session_key: sessionKey,
          mode: "pre_arrival",
          sender_role: senderRole,
          sender_name: senderName,
          content: finalMessageText,
          is_quick_chip: isQuickChip,
        });
        savedMsgId = appended.id;
        savedCreatedAt = appended.created_at;
      } catch {
        // Proceed to persist in bookings.issue_report JSONB below
      }
    }

    const newOrderMessage: OrderChatMessage = {
      id: savedMsgId,
      booking_id: booking.id,
      sender_role: senderRole,
      sender_name: senderName,
      message: finalMessageText,
      photo_url: uploadedPhotoUrl,
      is_quick_chip: isQuickChip,
      created_at: savedCreatedAt,
    };

    // 2. Persist cleanly inside existing bookings.issue_report JSONB (0 SQL migrations)
    // Preserve any existing dispute/issue_report fields untouched.
    const existingIssueReport = (booking.issue_report ?? null) as
      | Partial<IssueReportRecord>
      | null;
    const existingThread = normalizeJsonbOrderChat(booking);
    const updatedThread = [...existingThread, newOrderMessage].slice(-100);
    const nextIssueReport: Record<string, unknown> = {
      ...(existingIssueReport ?? {}),
      order_chat: updatedThread,
    };

    await admin
      .from("bookings")
      .update({
        issue_report: nextIssueReport,
        updated_at: nowIso,
      })
      .eq("id", booking.id);

    const { messages: storeRaw } = await listChatMessages(admin, sessionKey);
    const merged = mergeOrderMessages(
      storeRaw.map((m) => toOrderChatMessage(m, booking.id)),
      updatedThread
    );

    return apiOk(
      {
        message: newOrderMessage,
        messages: merged,
        read_only: false,
      },
      201
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to send order chat message.";
    return apiError(message, "ORDER_CHAT_SEND_FAILED", 500);
  }
}
