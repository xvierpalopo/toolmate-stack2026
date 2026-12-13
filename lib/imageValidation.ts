export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_MIME_EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type AllowedImageMime = keyof typeof ALLOWED_IMAGE_MIME_EXT;
export type AllowedImageExt = (typeof ALLOWED_IMAGE_MIME_EXT)[AllowedImageMime];

export type ImageBufferValidationResult =
  | {
      ok: true;
      mime: AllowedImageMime;
      ext: AllowedImageExt;
    }
  | {
      ok: false;
      code: "EMPTY_IMAGE" | "PHOTO_TOO_LARGE" | "INVALID_IMAGE_TYPE" | "INVALID_IMAGE_SIGNATURE";
      error: string;
    };

export function detectImageMimeFromBuffer(buf: Buffer): AllowedImageMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function validateImageBuffer(
  buf: Buffer,
  declaredMime?: string | null,
  maxBytes = MAX_IMAGE_UPLOAD_BYTES
): ImageBufferValidationResult {
  if (buf.length <= 0) {
    return {
      ok: false,
      code: "EMPTY_IMAGE",
      error: "Please select a valid JPG, PNG, or WebP photo.",
    };
  }
  if (buf.length > maxBytes) {
    const maxMb = Math.max(1, Math.round(maxBytes / (1024 * 1024)));
    return {
      ok: false,
      code: "PHOTO_TOO_LARGE",
      error: `Photo size must be ${maxMb} MB or smaller.`,
    };
  }
  const normalizedDeclared = (declaredMime || "").trim().toLowerCase();
  if (normalizedDeclared && !(normalizedDeclared in ALLOWED_IMAGE_MIME_EXT)) {
    return {
      ok: false,
      code: "INVALID_IMAGE_TYPE",
      error: "Only JPG, PNG, or WebP photos are supported.",
    };
  }
  const detected = detectImageMimeFromBuffer(buf);
  if (!detected) {
    return {
      ok: false,
      code: "INVALID_IMAGE_SIGNATURE",
      error: "Please upload a valid JPG, PNG, or WebP photo.",
    };
  }
  return {
    ok: true,
    mime: detected,
    ext: ALLOWED_IMAGE_MIME_EXT[detected],
  };
}

export function isSafeChatPhotoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/demo/") || trimmed.startsWith("/assets/")) {
    return !trimmed.toLowerCase().includes(".svg");
  }
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  if (!supabaseUrl) return false;
  try {
    const candidate = new URL(trimmed);
    const allowed = new URL(supabaseUrl);
    if (candidate.protocol !== "https:" && candidate.protocol !== "http:") {
      return false;
    }
    if (candidate.host !== allowed.host) return false;
    if (!candidate.pathname.startsWith("/storage/v1/object/")) return false;
    if (candidate.pathname.toLowerCase().endsWith(".svg")) return false;
    return true;
  } catch {
    return false;
  }
}
