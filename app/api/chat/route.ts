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
import {
  canUseOnlineConsult,
  sanitizeChatMessage,
} from "@/lib/consultSafety";
import {
  extractOnlineConsult,
  isTriageHighRisk,
  mergeOnlineConsultIntoTriage,
} from "@/lib/consultDefaults";
import { appendChatMessage, listChatMessages } from "@/lib/proChatStore";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";
import type {
  Booking,
  ChatMode,
  HandyTriageResult,
  ServiceRequest,
} from "@/types/database";

const CHAT_RATE_LIMIT = 30;
const CHAT_WINDOW_MS = 10 * 60 * 1000;
const CHAT_MAX_MESSAGE_LENGTH = 500;

const VALID_MODES: readonly ChatMode[] = ["pre_arrival", "online_consult"];
const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

const ACTIVE_ORDER_CHAT_STATUSES = new Set([
  "ACCEPTED",
  "QUOTE_SENT",
  "IN_PROGRESS",
  "DECLINED_PENDING_REPORT",
  "HANDOVER_REVIEW",
  "PENDING_CONFIRMATION",
  "DISPUTED",
]);

const READ_ONLY_PRE_ARRIVAL_STATUSES = new Set([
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

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const modeRaw = url.searchParams.get("mode")?.trim() || "";
    if (!(VALID_MODES as readonly string[]).includes(modeRaw)) {
      return apiError(
        "Invalid or missing mode. Expected 'pre_arrival' or 'online_consult'.",
        "INVALID_MODE",
        400
      );
    }
    const mode = modeRaw as ChatMode;

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    if (mode === "pre_arrival") {
      const bookingId = url.searchParams.get("bookingId")?.trim() || "";
      if (!isValidUuid(bookingId)) {
        return apiError(
          "bookingId must be a valid UUID.",
          "INVALID_BOOKING_ID",
          400
        );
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
      const { messages, storage } = await listChatMessages(admin, sessionKey);
      return apiOk(
        {
          mode,
          booking_id: booking.id,
          booking_status: booking.status,
          read_only: !ACTIVE_ORDER_CHAT_STATUSES.has(booking.status),
          messages,
          storage,
        },
        200
      );
    }

    const sessionId = url.searchParams.get("sessionId")?.trim() || "";
    if (!SESSION_ID_REGEX.test(sessionId)) {
      return apiError(
        "sessionId must be 4 to 64 alphanumeric, dash, or underscore characters.",
        "INVALID_SESSION_ID",
        400
      );
    }

    const sessionKey = `consult:${sessionId}`;
    const { messages, storage } = await listChatMessages(admin, sessionKey);
    return apiOk(
      {
        mode,
        session_id: sessionId,
        read_only: false,
        messages,
        storage,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load chat messages.";
    return apiError(message, "CHAT_FETCH_FAILED", 500);
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limitRes = consumeRateLimit(
    `chat:${ip}`,
    CHAT_RATE_LIMIT,
    CHAT_WINDOW_MS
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
        mode: formData.get("mode")?.toString() || "",
        booking_id: formData.get("booking_id")?.toString() || "",
        session_id: formData.get("session_id")?.toString() || "",
        sender_role: formData.get("sender_role")?.toString() || "",
        sender_name: formData.get("sender_name")?.toString() || "",
        content: formData.get("content")?.toString() || "",
        is_quick_chip: formData.get("is_quick_chip") === "true",
      };
    } else {
      body = await parseJsonBody(request);
    }

    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const modeRaw = typeof body.mode === "string" ? body.mode.trim() : "";
    if (!(VALID_MODES as readonly string[]).includes(modeRaw)) {
      return apiError(
        "Invalid mode. Expected 'pre_arrival' or 'online_consult'.",
        "INVALID_MODE",
        400
      );
    }
    const mode = modeRaw as ChatMode;

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    let uploadedPhotoUrl: string | null = null;
    if (uploadedPhotoFile) {
      const mime = uploadedPhotoFile.type || "image/jpeg";
      if (!mime.startsWith("image/") || mime.includes("svg")) {
        return apiError(
          "Only JPG, PNG, or WebP photos are supported in chat.",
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
            .upload(objectPath, buffer, {
              contentType: mime,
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
        // Fallback to compact inline data URL when storage bucket is unavailable
      }
      if (!uploadedPhotoUrl) {
        uploadedPhotoUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      }
    }

    const rawText = typeof body.content === "string" ? body.content.trim() : "";
    if (rawText.length > CHAT_MAX_MESSAGE_LENGTH) {
      return apiError(
        "Your message is too long. Please keep it under 500 characters.",
        "MESSAGE_TOO_LONG",
        400
      );
    }
    let finalText = "";
    if (uploadedPhotoUrl) {
      const captionCheck = rawText ? sanitizeChatMessage(rawText) : null;
      const safeCaption = captionCheck && captionCheck.ok ? captionCheck.text : "";
      finalText = safeCaption
        ? `[photo:${uploadedPhotoUrl}]\n${safeCaption}`
        : `[photo:${uploadedPhotoUrl}]`;
    } else {
      const check = sanitizeChatMessage(body.content);
      if (!check.ok) {
        return apiError(check.error, "INVALID_MESSAGE", 400);
      }
      finalText = check.text;
    }

    const sanitized = { ok: true as const, text: finalText };

    const isQuickChip = Boolean(body.is_quick_chip);

    if (mode === "pre_arrival") {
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
      if (senderRoleRaw !== "homeowner" && senderRoleRaw !== "technician") {
        return apiError(
          "sender_role must be 'homeowner' or 'technician'.",
          "INVALID_SENDER_ROLE",
          400
        );
      }
      const senderRole = senderRoleRaw;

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
          senderRole
        );
        if (forbidden) return forbidden;
      }

      if (!ACTIVE_ORDER_CHAT_STATUSES.has(booking.status)) {
        if (READ_ONLY_PRE_ARRIVAL_STATUSES.has(booking.status)) {
          return apiError(
            "Order chat is read-only after the booking is closed.",
            "CHAT_READ_ONLY",
            409
          );
        }
        return apiError(
          `Order chat is only active once the technician accepts the job (current status: ${booking.status}).`,
          "CHAT_UNAVAILABLE",
          409
        );
      }

      const senderName =
        typeof body.sender_name === "string" && body.sender_name.trim()
          ? body.sender_name.trim().slice(0, 60)
          : senderRole === "technician"
            ? "Technician"
            : "Homeowner";

      const sessionKey = `booking:${booking.id}`;
      const { message, storage } = await appendChatMessage(admin, {
        booking_id: booking.id,
        session_key: sessionKey,
        mode: "pre_arrival",
        sender_role: senderRole,
        sender_name: senderName,
        content: sanitized.text,
        is_quick_chip: isQuickChip,
      });

      const { messages } = await listChatMessages(admin, sessionKey);
      return apiOk(
        {
          message,
          messages,
          read_only: false,
          storage,
        },
        201
      );
    }

    // mode === "online_consult" (100% Human <-> Human, zero AI auto-replies)
    const sessionId =
      typeof body.session_id === "string" ? body.session_id.trim() : "";
    if (!SESSION_ID_REGEX.test(sessionId)) {
      return apiError(
        "session_id must be 4 to 64 alphanumeric, dash, or underscore characters.",
        "INVALID_SESSION_ID",
        400
      );
    }

    const triageContext =
      body.triage_context &&
      typeof body.triage_context === "object" &&
      !Array.isArray(body.triage_context)
        ? (body.triage_context as Partial<HandyTriageResult>)
        : undefined;

    const safetyCheck = canUseOnlineConsult(triageContext);
    if (!safetyCheck.allowed) {
      return apiError(
        safetyCheck.reason ||
          "Online Tech Consultant is disabled for high-risk safety issues.",
        "CONSULT_BLOCKED_HIGH_RISK",
        403
      );
    }

    const requestId =
      typeof body.request_id === "string" && isValidUuid(body.request_id)
        ? body.request_id.trim()
        : null;

    let linkedRequest: ServiceRequest | null = null;
    if (requestId) {
      const { data: reqRow } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (reqRow) {
        linkedRequest = reqRow as ServiceRequest;
        if (isTriageHighRisk(linkedRequest.ai_triage_json)) {
          return apiError(
            "Online Tech Consultant is disabled for high-risk safety issues.",
            "CONSULT_BLOCKED_HIGH_RISK",
            403
          );
        }
        const consult = extractOnlineConsult(linkedRequest.ai_triage_json);
        if (
          consult &&
          (consult.status === "HAZARD_FLAGGED" ||
            consult.status === "COMPLETED_DIY" ||
            consult.status === "ESCALATED")
        ) {
          return apiError(
            "This consultation is now read-only.",
            "CONSULT_READ_ONLY",
            409
          );
        }
      }
    }

    const consultSenderRole =
      body.sender_role === "technician" ? "technician" : "homeowner";
    const senderName =
      typeof body.sender_name === "string" && body.sender_name.trim()
        ? body.sender_name.trim().slice(0, 60)
        : consultSenderRole === "technician"
          ? "Specialist"
          : "Homeowner";

    const sessionKey = `consult:${sessionId}`;
    const { message, storage } = await appendChatMessage(admin, {
      booking_id: null,
      session_key: sessionKey,
      mode: "online_consult",
      sender_role: consultSenderRole,
      sender_name: senderName,
      content: sanitized.text,
      is_quick_chip: isQuickChip,
    });

    if (linkedRequest) {
      const existingConsult = extractOnlineConsult(linkedRequest.ai_triage_json);
      if (existingConsult) {
        const mergedTriage = mergeOnlineConsultIntoTriage(
          linkedRequest.ai_triage_json,
          {
            messages: [
              ...existingConsult.messages,
              {
                id: message.id,
                sender_role: consultSenderRole,
                sender_name: senderName,
                content: sanitized.text,
                created_at: message.created_at,
              },
            ],
            updated_at: new Date().toISOString(),
          }
        );
        await admin
          .from("service_requests")
          .update({ ai_triage_json: mergedTriage })
          .eq("id", linkedRequest.id);
      }
    }

    const { messages } = await listChatMessages(admin, sessionKey);
    return apiOk(
      {
        message,
        reply: null,
        messages,
        read_only: false,
        storage,
      },
      201
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to send chat message.";
    return apiError(message, "CHAT_SEND_FAILED", 500);
  }
}
