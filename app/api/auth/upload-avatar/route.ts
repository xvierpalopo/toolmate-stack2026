import { apiError, apiOk, createSupabaseAdmin } from "@/lib/supabase";
import { validateAvatarUploadFile } from "@/lib/avatars";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  validateImageBuffer,
} from "@/lib/imageValidation";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";

const AVATAR_UPLOAD_RATE_LIMIT = 15;
const AVATAR_UPLOAD_WINDOW_MS = 10 * 60 * 1000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Upload timed out")), ms)
    ),
  ]);
}

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limitRes = consumeRateLimit(
    `upload-avatar:${ip}`,
    AVATAR_UPLOAD_RATE_LIMIT,
    AVATAR_UPLOAD_WINDOW_MS
  );
  if (!limitRes.allowed) {
    return buildRateLimitResponse(
      limitRes.retryAfterSeconds,
      "Too many profile photo uploads. Please wait a few minutes and try again."
    );
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return apiError(
        "Expected multipart/form-data with a profile photo file.",
        "INVALID_CONTENT_TYPE",
        400
      );
    }

    const formData = await request.formData();
    const file = formData.get("photo");
    if (!(file instanceof File)) {
      return apiError(
        "Please select a profile photo to upload.",
        "MISSING_PHOTO",
        400
      );
    }

    const validation = validateAvatarUploadFile({
      type: file.type,
      size: file.size,
    });
    if (!validation.ok) {
      return apiError(
        validation.error || "Invalid profile photo file.",
        "INVALID_AVATAR_FILE",
        400
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const imgCheck = validateImageBuffer(
      buffer,
      file.type,
      MAX_IMAGE_UPLOAD_BYTES
    );
    if (!imgCheck.ok) {
      return apiError(
        imgCheck.error || "Invalid profile photo file.",
        "INVALID_AVATAR_FILE",
        400
      );
    }

    const mime = imgCheck.mime;
    const ext = imgCheck.ext;
    const objectPath = `avatars/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const hasLiveSupabase =
      Boolean(supabaseUrl) && !supabaseUrl.includes("placeholder.supabase.co");

    let finalUrl: string | null = null;
    let storage: "supabase_storage" | "inline_fallback" = "inline_fallback";

    if (hasLiveSupabase) {
      try {
        const admin = createSupabaseAdmin();
        const { error: uploadErr } = await withTimeout(
          admin.storage.from("issue-photos").upload(objectPath, buffer, {
            contentType: mime,
            upsert: false,
          }),
          8000
        );

        if (!uploadErr) {
          const { data: pubData } = admin.storage
            .from("issue-photos")
            .getPublicUrl(objectPath);
          if (pubData?.publicUrl) {
            finalUrl = pubData.publicUrl;
            storage = "supabase_storage";
          }
        }
      } catch {
        // Fall through to inline data URL fallback when storage is unavailable
      }
    }

    if (!finalUrl) {
      finalUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      storage = "inline_fallback";
    }

    // If an authenticated user uploaded their avatar, sync user_metadata.avatar_url
    const bearer = extractBearerToken(request);
    if (bearer && hasLiveSupabase && storage === "supabase_storage") {
      try {
        const admin = createSupabaseAdmin();
        const { data: userData } = await admin.auth.getUser(bearer);
        if (userData?.user) {
          const existingMeta = (userData.user.user_metadata ?? {}) as Record<
            string,
            unknown
          >;
          await admin.auth.admin.updateUserById(userData.user.id, {
            user_metadata: {
              ...existingMeta,
              avatar_url: finalUrl,
            },
          });
        }
      } catch {
        // Client also calls supabase.auth.updateUser as primary sync
      }
    }

    return apiOk(
      {
        url: finalUrl,
        path: objectPath,
        storage,
      },
      201
    );
  } catch {
    return apiError(
      "Unable to upload profile photo right now. Please try again.",
      "AVATAR_UPLOAD_FAILED",
      500
    );
  }
}
