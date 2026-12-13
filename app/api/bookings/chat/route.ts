import { randomUUID } from "node:crypto";
import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  assertAnonymousBookingPilotScope,
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import { getAdminSession, requireAdminAuth } from "@/lib/adminAuth";
import { sanitizeChatMessage } from "@/lib/consultSafety";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  validateImageBuffer,
} from "@/lib/imageValidation";
import { appendChatMessage, listChatMessages } from "@/lib/proChatStore";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";

const BOOKINGS_CHAT_RATE_LIMIT = 30;
const BOOKINGS_CHAT_WINDOW_MS = 10 * 60 * 1000;
import type {
  Booking,
  BookingChatMessage,
  IssueReportRecord,
  OrderChatMessage,
} from "@/types/database";

const VALID_ORDER_CHAT_ROLES = ["homeowner", "technician", "admin"] as const;
type OrderChatRole = (typeof VALID_ORDER_CHAT_ROLES)[number];

const VALID_CHANNELS = [
  "order",
  "support_homeowner",
  "support_technician",
] as const;
type OrderChatChannel = (typeof VALID_CHANNELS)[number];

interface ExtendedOrderChatMessage extends OrderChatMessage {
  channel?: OrderChatChannel;
  content?: string;
  sender_email?: string | null;
  image_url?: string | null;
}

const TERMINAL_ORDER_CHAT_STATUSES = new Set([
  "COMPLETED",
  "HANDOVER_COMPLETED",
  "REFUNDED",
  "CANCELLED",
]);

function normalizeChannel(raw: unknown): OrderChatChannel {
  if (raw === "support_homeowner" || raw === "support_technician") {
    return raw;
  }
  return "order";
}

function hasBookingHazardFlag(booking: Booking): boolean {
  const issue = booking.issue_report as Record<string, unknown> | null | undefined;
  const hf =
    issue &&
    typeof issue.hazard_flag === "object" &&
    issue.hazard_flag !== null &&
    !Array.isArray(issue.hazard_flag)
      ? (issue.hazard_flag as Record<string, unknown>)
      : null;
  return Boolean(hf && hf.flagged === true);
}

function isChannelWritable(
  booking: Booking,
  channel: OrderChatChannel
): boolean {
  if (channel === "order") {
    return ACTIVE_ORDER_CHAT_STATUSES.has(booking.status);
  }
  return (
    ACTIVE_ORDER_CHAT_STATUSES.has(booking.status) ||
    booking.status === "UNDER_CS_REVIEW" ||
    (booking.status === "WAITING_TECH" && hasBookingHazardFlag(booking))
  );
}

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

function normalizeJsonbOrderChat(booking: Booking): ExtendedOrderChatMessage[] {
  const raw = booking.issue_report?.order_chat;
  if (!Array.isArray(raw)) return [];
  return (raw as unknown as Array<Record<string, unknown>>)
    .filter((item) => Boolean(item && typeof item === "object"))
    .map((item) => {
      const text =
        typeof item.content === "string" && item.content.trim()
          ? item.content
          : typeof item.message === "string"
            ? item.message
            : "";
      const roleRaw = String(item.sender_role ?? "homeowner");
      const senderRole: OrderChatRole =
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
        id:
          typeof item.id === "string" && item.id.trim()
            ? item.id
            : randomUUID(),
        booking_id:
          typeof item.booking_id === "string" && item.booking_id.trim()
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
        is_quick_chip: Boolean(item.is_quick_chip),
        created_at:
          typeof item.created_at === "string" && item.created_at
            ? item.created_at
            : new Date().toISOString(),
      };
    });
}

function toOrderChatMessage(
  msg: BookingChatMessage,
  bookingId: string
): ExtendedOrderChatMessage {
  const role: OrderChatRole =
    msg.sender_role === "technician"
      ? "technician"
      : msg.sender_role === "admin"
        ? "admin"
        : "homeowner";
  return {
    id: msg.id,
    booking_id: msg.booking_id || bookingId,
    channel: "order",
    sender_role: role,
    sender_name: msg.sender_name,
    message: msg.content,
    content: msg.content,
    is_quick_chip: Boolean(msg.is_quick_chip),
    created_at: msg.created_at,
  };
}

function mergeOrderMessages(
  fromStore: ExtendedOrderChatMessage[],
  fromJsonb: ExtendedOrderChatMessage[]
): ExtendedOrderChatMessage[] {
  const seen = new Set<string>();
  const combined: ExtendedOrderChatMessage[] = [];
  for (const item of [...fromJsonb, ...fromStore]) {
    const ch = item.channel ?? "order";
    const dedupKey = `${ch}|${item.sender_role}|${item.message}|${item.created_at.slice(0, 19)}`;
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

    const rawChannel = url.searchParams.get("channel")?.trim() || "";
    if (
      rawChannel &&
      !(VALID_CHANNELS as readonly string[]).includes(rawChannel)
    ) {
      return apiError(
        "channel must be 'order', 'support_homeowner', or 'support_technician'.",
        "INVALID_CHANNEL",
        400
      );
    }
    const channel: OrderChatChannel = rawChannel
      ? (rawChannel as OrderChatChannel)
      : "order";
    const viewerRole =
      url.searchParams.get("role")?.trim() ||
      url.searchParams.get("viewerRole")?.trim() ||
      "";

    const admin = createSupabaseAdmin();
    const adminSession = getAdminSession(request);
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
    if (!adminSession) {
      if (authUser) {
        const requiredRole =
          channel === "support_homeowner"
            ? "homeowner"
            : channel === "support_technician"
              ? "technician"
              : "participant";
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

        if (channel === "support_homeowner" && viewerRole === "technician") {
          return apiError(
            "Technicians cannot access homeowner support chat.",
            "FORBIDDEN",
            403
          );
        }
        if (channel === "support_technician" && viewerRole === "homeowner") {
          return apiError(
            "Homeowners cannot access technician support chat.",
            "FORBIDDEN",
            403
          );
        }
      }
    }

    const jsonbMessages = normalizeJsonbOrderChat(booking);
    let filteredMessages: ExtendedOrderChatMessage[];
    if (channel === "order") {
      const sessionKey = `booking:${booking.id}`;
      const { messages: storeRaw } = await listChatMessages(admin, sessionKey);
      const storeMessages = storeRaw.map((m) =>
        toOrderChatMessage(m, booking.id)
      );
      filteredMessages = mergeOrderMessages(
        storeMessages,
        jsonbMessages.filter((m) => (m.channel ?? "order") === "order")
      );
    } else {
      filteredMessages = jsonbMessages
        .filter((m) => m.channel === channel)
        .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    }

    return apiOk(
      {
        booking_id: booking.id,
        booking_status: booking.status,
        channel,
        has_hazard_flag: hasBookingHazardFlag(booking),
        read_only: !isChannelWritable(booking, channel),
        messages: filteredMessages,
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
  const ip = getClientIp(request);
  const limitRes = consumeRateLimit(
    `bookings-chat:${ip}`,
    BOOKINGS_CHAT_RATE_LIMIT,
    BOOKINGS_CHAT_WINDOW_MS
  );
  if (!limitRes.allowed) {
    return buildRateLimitResponse(
      limitRes.retryAfterSeconds,
      "You've sent too many messages in a short time. Please wait a moment and try again."
    );
  }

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
        channel: formData.get("channel")?.toString() || "",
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

    const rawMsg =
      typeof body.message === "string"
        ? body.message.trim()
        : typeof body.content === "string"
          ? body.content.trim()
          : "";

    let sanitizedTextWithoutPhoto = "";
    if (!uploadedPhotoFile) {
      const check = sanitizeChatMessage(rawMsg);
      if (!check.ok) {
        return apiError(check.error, "INVALID_MESSAGE", 400);
      }
      sanitizedTextWithoutPhoto = check.text;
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

    const rawChannel =
      typeof body.channel === "string" ? body.channel.trim() : "";
    if (
      rawChannel &&
      !(VALID_CHANNELS as readonly string[]).includes(rawChannel)
    ) {
      return apiError(
        "channel must be 'order', 'support_homeowner', or 'support_technician'.",
        "INVALID_CHANNEL",
        400
      );
    }

    const booking = bookingRow as Booking;
    let verifiedAdminName: string | null = null;
    let verifiedAdminEmail: string | null = null;
    let targetChannel: OrderChatChannel;

    if (senderRole === "admin") {
      const adminAuth = requireAdminAuth(request);
      if (adminAuth.response) return adminAuth.response;
      if (rawChannel === "order") {
        return apiError(
          "Order chat between homeowner and technician is read-only for Admin.",
          "ORDER_CHAT_READ_ONLY",
          403
        );
      }
      verifiedAdminName = adminAuth.session.name;
      verifiedAdminEmail = adminAuth.session.email;
      targetChannel =
        rawChannel === "support_technician"
          ? "support_technician"
          : "support_homeowner";
    } else if (senderRole === "homeowner") {
      targetChannel = rawChannel ? (rawChannel as OrderChatChannel) : "order";
      if (targetChannel === "support_technician") {
        return apiError(
          "Homeowners cannot post to technician support chat.",
          "FORBIDDEN",
          403
        );
      }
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
    } else {
      targetChannel = rawChannel ? (rawChannel as OrderChatChannel) : "order";
      if (targetChannel === "support_homeowner") {
        return apiError(
          "Technicians cannot post to homeowner support chat.",
          "FORBIDDEN",
          403
        );
      }
      if (authUser) {
        const forbidden = await assertBookingParticipant(
          admin,
          booking,
          authUser.id,
          "technician"
        );
        if (forbidden) return forbidden;
      } else {
        const anonBlocked = await assertAnonymousBookingPilotScope(
          admin,
          booking
        );
        if (anonBlocked) return anonBlocked;
      }
    }

    if (!isChannelWritable(booking, targetChannel)) {
      if (
        TERMINAL_ORDER_CHAT_STATUSES.has(booking.status) ||
        (targetChannel === "order" &&
          READ_ONLY_ORDER_CHAT_STATUSES.has(booking.status))
      ) {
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

    let uploadedPhotoUrl: string | null = null;
    if (uploadedPhotoFile) {
      if (uploadedPhotoFile.size > MAX_IMAGE_UPLOAD_BYTES) {
        return apiError(
          "Photo must be smaller than 5 MB.",
          "PHOTO_TOO_LARGE",
          400
        );
      }
      const buffer = Buffer.from(await uploadedPhotoFile.arrayBuffer());
      const imgCheck = validateImageBuffer(
        buffer,
        uploadedPhotoFile.type,
        MAX_IMAGE_UPLOAD_BYTES
      );
      if (!imgCheck.ok) {
        return apiError(
          imgCheck.error,
          imgCheck.code === "PHOTO_TOO_LARGE"
            ? "PHOTO_TOO_LARGE"
            : "INVALID_PHOTO",
          400
        );
      }
      const objectPath = `chat/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${imgCheck.ext}`;
      try {
        const { error: uploadErr } = await withTimeout(
          admin.storage
            .from("issue-photos")
            .upload(objectPath, buffer, {
              contentType: imgCheck.mime,
              upsert: false,
            }),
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
        // Handled cleanly below with HTTP 502 (no base64 DB fallback)
      }
      if (!uploadedPhotoUrl) {
        return apiError(
          "Unable to upload your photo right now. Please try again.",
          "CHAT_PHOTO_UPLOAD_FAILED",
          502
        );
      }
    }

    let finalMessageText = sanitizedTextWithoutPhoto;
    if (uploadedPhotoUrl) {
      const captionCheck = rawMsg ? sanitizeChatMessage(rawMsg) : null;
      const safeCaption = captionCheck && captionCheck.ok ? captionCheck.text : "";
      finalMessageText = safeCaption
        ? `[photo:${uploadedPhotoUrl}]\n${safeCaption}`
        : `[photo:${uploadedPhotoUrl}]`;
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

    // 1. Write ONLY homeowner/technician messages on channel='order' to booking_messages.
    // Support channels (support_homeowner, support_technician) and ALL admin messages
    // stay strictly in bookings.issue_report.order_chat JSONB.
    let savedMsgId: string = randomUUID();
    let savedCreatedAt: string = nowIso;
    if (targetChannel === "order" && senderRole !== "admin") {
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

    const newOrderMessage: ExtendedOrderChatMessage = {
      id: savedMsgId,
      booking_id: booking.id,
      channel: targetChannel,
      sender_role: senderRole,
      sender_name: senderName,
      ...(verifiedAdminEmail ? { sender_email: verifiedAdminEmail } : {}),
      message: finalMessageText,
      content: finalMessageText,
      photo_url: uploadedPhotoUrl,
      image_url: uploadedPhotoUrl,
      is_quick_chip: isQuickChip,
      created_at: savedCreatedAt,
    };

    // 2. Persist cleanly inside existing bookings.issue_report JSONB (0 SQL migrations)
    // Preserve any existing dispute/issue_report fields untouched.
    const existingIssueReport = (booking.issue_report ?? null) as
      | Partial<IssueReportRecord>
      | null;
    const existingThread = normalizeJsonbOrderChat(booking);
    const updatedThread = [...existingThread, newOrderMessage].slice(-150);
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

    let responseMessages: ExtendedOrderChatMessage[];
    if (targetChannel === "order") {
      const { messages: storeRaw } = await listChatMessages(admin, sessionKey);
      responseMessages = mergeOrderMessages(
        storeRaw.map((m) => toOrderChatMessage(m, booking.id)),
        updatedThread.filter((m) => (m.channel ?? "order") === "order")
      );
    } else {
      responseMessages = updatedThread
        .filter((m) => m.channel === targetChannel)
        .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    }

    return apiOk(
      {
        message: newOrderMessage,
        messages: responseMessages,
        channel: targetChannel,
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
