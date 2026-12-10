import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { apiError } from "@/lib/supabase";

export const ADMIN_SESSION_COOKIE = "toolmate_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

/**
 * Sandbox fallback PIN used ONLY when process.env.ADMIN_ACCESS_PIN is not set.
 * Override via ADMIN_ACCESS_PIN in local .env.local or Vercel Production env.
 */
export const SANDBOX_FALLBACK_ADMIN_PIN = "202604";

export function getConfiguredAdminPin(): {
  pin: string;
  isSandboxFallback: boolean;
} {
  const envPin = process.env.ADMIN_ACCESS_PIN?.trim();
  if (envPin && envPin.length >= 4) {
    return { pin: envPin, isSandboxFallback: false };
  }
  return { pin: SANDBOX_FALLBACK_ADMIN_PIN, isSandboxFallback: true };
}

function getSigningSecret(): Buffer {
  const raw =
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.ADMIN_ACCESS_PIN?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    `toolmate-sandbox-admin-${SANDBOX_FALLBACK_ADMIN_PIN}`;
  return createHash("sha256").update(raw).digest();
}

export function verifyAdminPin(inputPin: string): boolean {
  const candidate = (inputPin || "").trim();
  if (!candidate) return false;
  const { pin: expected } = getConfiguredAdminPin();
  // Hash both sides to fixed 32-byte digests before timingSafeEqual so lengths never leak
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

interface AdminSessionPayload {
  role: "admin";
  iat: number;
  exp: number;
}

export function createAdminSessionToken(): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    role: "admin",
    iat: nowSec,
    exp: nowSec + ADMIN_SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sigB64 = createHmac("sha256", getSigningSecret())
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sigB64}`;
}

export function verifyAdminSessionToken(
  token: string | null | undefined
): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSigB64 = createHmac("sha256", getSigningSecret())
    .update(payloadB64)
    .digest("base64url");

  const sigBuf = Buffer.from(sigB64, "utf8");
  const expectedBuf = Buffer.from(expectedSigB64, "utf8");
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<AdminSessionPayload>;
    if (parsed.role !== "admin") return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== "number" || parsed.exp <= nowSec) return false;
    return true;
  } catch {
    return false;
  }
}

export function extractCookieValue(
  cookieHeader: string | null | undefined,
  name: string
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function isAdminRequestAuthenticated(request: Request): boolean {
  const token = extractCookieValue(
    request.headers.get("cookie"),
    ADMIN_SESSION_COOKIE
  );
  return verifyAdminSessionToken(token);
}

export function requireAdminAuth(request: Request): Response | null {
  if (isAdminRequestAuthenticated(request)) {
    return null;
  }
  return apiError(
    "Admin authentication is required to access this endpoint.",
    "ADMIN_UNAUTHORIZED",
    401
  );
}

export function buildAdminSetCookieHeader(token: string): string {
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${ADMIN_SESSION_TTL_SECONDS}`,
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildAdminClearCookieHeader(): string {
  const parts = [
    `${ADMIN_SESSION_COOKIE}=`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    "Max-Age=0",
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  return parts.join("; ");
}
