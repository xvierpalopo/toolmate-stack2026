import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  isValidUuid,
} from "@/lib/supabase";
import {
  assertAnonymousBookingPilotScope,
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import { validateImageBuffer } from "@/lib/imageValidation";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";
import type { Booking } from "@/types/database";

const PROOF_UPLOAD_RATE_LIMIT = 20;
const PROOF_UPLOAD_WINDOW_MS = 10 * 60 * 1000;

const ALLOWED_FOLDERS = new Set(["completion", "handover", "dispute"]);
const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB
const MIME_EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Upload timed out")), ms)
    ),
  ]);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limitRes = consumeRateLimit(
    `upload-proof:${ip}`,
    PROOF_UPLOAD_RATE_LIMIT,
    PROOF_UPLOAD_WINDOW_MS
  );
  if (!limitRes.allowed) {
    return buildRateLimitResponse(
      limitRes.retryAfterSeconds,
      "Too many photo uploads. Please wait a few minutes and try again."
    );
  }

  try {
    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return apiError(
        "Please upload a valid photo file.",
        "INVALID_CONTENT_TYPE",
        400
      );
    }

    const formData = await request.formData();
    const rawFolder = formData.get("folder");
    const folder = typeof rawFolder === "string" ? rawFolder.trim().toLowerCase() : "";
    if (!ALLOWED_FOLDERS.has(folder)) {
      return apiError(
        "Please choose a valid photo category.",
        "INVALID_FOLDER",
        400
      );
    }

    const rawFile = formData.get("photo") ?? formData.get("file");
    if (!(rawFile instanceof File)) {
      return apiError(
        "Please select a photo to upload.",
        "MISSING_PHOTO",
        400
      );
    }

    const mime = (rawFile.type || "").trim().toLowerCase();
    const ext = MIME_EXT_MAP[mime];
    if (!ext) {
      return apiError(
        "Please upload a JPG, PNG, or WebP photo.",
        "INVALID_PROOF_FILE",
        400
      );
    }

    if (rawFile.size <= 0 || rawFile.size > MAX_PROOF_BYTES) {
      return apiError(
        "Photo size must be 5 MB or smaller.",
        "INVALID_PROOF_FILE",
        400
      );
    }

    const rawBookingId = formData.get("bookingId") ?? formData.get("booking_id");
    const bookingId =
      typeof rawBookingId === "string" ? rawBookingId.trim() : "";

    if (auth.user) {
      if (!bookingId || !isValidUuid(bookingId)) {
        return apiError(
          "Please select a valid booking before uploading.",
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
        return apiError(
          "Unable to verify booking access right now.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!bookingRow) {
        return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
      }

      const requiredRole = folder === "dispute" ? "participant" : "technician";
      const forbidden = await assertBookingParticipant(
        admin,
        bookingRow as Booking,
        auth.user.id,
        requiredRole
      );
      if (forbidden) return forbidden;
    } else {
      if (!bookingId || !isValidUuid(bookingId)) {
        return apiError(
          "Please sign in to access this account.",
          "AUTH_REQUIRED",
          401
        );
      }
      const { data: bookingRow, error: bookingErr } = await admin
        .from("bookings")
        .select("id, request_id, technician_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (bookingErr) {
        return apiError(
          "Unable to verify booking access right now.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!bookingRow) {
        return apiError(
          "Please sign in to access this account.",
          "AUTH_REQUIRED",
          401
        );
      }
      const anonBlocked = await assertAnonymousBookingPilotScope(
        admin,
        bookingRow as Booking
      );
      if (anonBlocked) return anonBlocked;
    }

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    const imgCheck = validateImageBuffer(buffer, mime, MAX_PROOF_BYTES);
    if (!imgCheck.ok) {
      return apiError(
        imgCheck.error || "Please upload a valid JPG, PNG, or WebP photo.",
        "INVALID_PROOF_FILE",
        400
      );
    }

    const safeBookingId =
      bookingId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "order";
    const objectPath = `${folder}/${safeBookingId}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}.${imgCheck.ext}`;

    const { error: uploadErr } = await withTimeout(
      admin.storage.from("issue-photos").upload(objectPath, buffer, {
        contentType: imgCheck.mime,
        upsert: false,
      }),
      8000
    );

    if (uploadErr) {
      return apiError(
        "Unable to upload your photo right now. Please try again.",
        "PROOF_UPLOAD_FAILED",
        502
      );
    }

    const { data: pubData } = admin.storage
      .from("issue-photos")
      .getPublicUrl(objectPath);
    const publicUrl = pubData?.publicUrl;

    if (!publicUrl) {
      return apiError(
        "Unable to upload your photo right now. Please try again.",
        "PROOF_UPLOAD_FAILED",
        502
      );
    }

    return apiOk({ url: publicUrl, path: objectPath }, 201, { url: publicUrl });
  } catch {
    return apiError(
      "Unable to upload your photo right now. Please try again.",
      "PROOF_UPLOAD_FAILED",
      502
    );
  }
}
