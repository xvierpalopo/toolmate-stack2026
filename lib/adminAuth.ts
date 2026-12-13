import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { apiError } from "@/lib/supabase";

export const ADMIN_SESSION_COOKIE = "toolmate_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
export const DEFAULT_ADMIN_ROLE = "Operations Admin";

export interface AdminSessionUser {
  sub: string;
  email: string;
  name: string;
  avatar_url: string | null;
  role?: string;
}

interface AdminSessionPayload {
  sub: string;
  email: string;
  name: string;
  avatar_url: string | null;
  role: "admin";
  display_role?: string;
  iat: number;
  exp: number;
}

export type AdminCredentialVerifyResult =
  | { ok: true; admin: AdminSessionUser }
  | { ok: false; status: 401 | 503; code: string; error: string };

export type AdminCredentialVerifier = (
  email: string,
  password: string
) => Promise<AdminSessionUser | null>;

let testCredentialVerifier: AdminCredentialVerifier | null = null;

/** Test-only hook for deterministic Vitest runs without network calls. */
export function setAdminCredentialVerifierForTest(
  verifier: AdminCredentialVerifier | null
): void {
  testCredentialVerifier = verifier;
}

export function getAllowedAdminEmails(): string[] {
  const raw = process.env.ADMIN_ALLOWED_EMAILS || "";
  return raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmailAllowed(email: string): boolean {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized) return false;
  return getAllowedAdminEmails().includes(normalized);
}

function getSigningSecret(): Buffer | null {
  const explicitSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicitSecret) {
    return createHash("sha256").update(explicitSecret).digest();
  }
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceRoleKey) {
    return createHash("sha256")
      .update(`toolmate-admin-session:${serviceRoleKey}`)
      .digest();
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return createHash("sha256")
    .update("toolmate-admin-session:local-dev-fallback")
    .digest();
}

async function defaultVerifyWithSupabase(
  email: string,
  password: string
): Promise<AdminSessionUser | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    throw new Error("SUPABASE_ENV_MISSING");
  }

  // Ephemeral stateless server client so user browser auth storage (sb-*-auth-token) is never touched
  const authClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await authClient.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data?.user?.id || !data.user.email) {
    return null;
  }

  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const normalizedEmail = data.user.email.trim().toLowerCase();
  const name =
    typeof meta.full_name === "string" && meta.full_name.trim()
      ? meta.full_name.trim().slice(0, 80)
      : typeof meta.name === "string" && meta.name.trim()
        ? meta.name.trim().slice(0, 80)
        : normalizedEmail.split("@")[0] || "Admin";
  const avatarUrl =
    typeof meta.avatar_url === "string" && meta.avatar_url.trim()
      ? meta.avatar_url.trim()
      : null;
  const displayRole =
    typeof meta.admin_role === "string" && meta.admin_role.trim()
      ? meta.admin_role.trim().slice(0, 48)
      : typeof meta.role_label === "string" && meta.role_label.trim()
        ? meta.role_label.trim().slice(0, 48)
        : DEFAULT_ADMIN_ROLE;

  return {
    sub: data.user.id,
    email: normalizedEmail,
    name,
    avatar_url: avatarUrl,
    role: displayRole,
  };
}

export async function verifyAdminPasswordStateless(
  rawEmail: string,
  rawPassword: string
): Promise<boolean> {
  const email = (rawEmail || "").trim().toLowerCase();
  const password = rawPassword || "";
  if (!email || !password) return false;
  try {
    const verifier = testCredentialVerifier ?? defaultVerifyWithSupabase;
    const verified = await verifier(email, password);
    return Boolean(
      verified && verified.email.trim().toLowerCase() === email
    );
  } catch {
    return false;
  }
}

export async function verifyAdminCredentials(
  rawEmail: string,
  rawPassword: string
): Promise<AdminCredentialVerifyResult> {
  const allowedEmails = getAllowedAdminEmails();
  if (allowedEmails.length === 0) {
    console.warn("[adminAuth] ADMIN_ALLOWED_EMAILS is not configured.");
    return {
      ok: false,
      status: 503,
      code: "ADMIN_AUTH_UNCONFIGURED",
      error: "Admin sign-in is currently unavailable.",
    };
  }

  if (!getSigningSecret()) {
    console.warn(
      "[adminAuth] ADMIN_SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY is required in production."
    );
    return {
      ok: false,
      status: 503,
      code: "ADMIN_AUTH_UNCONFIGURED",
      error: "Admin sign-in is currently unavailable.",
    };
  }

  const email = (rawEmail || "").trim().toLowerCase();
  const password = rawPassword || "";

  // Return identical 401 message for non-allowlisted email or wrong password (anti-enumeration)
  if (!email || !password || !allowedEmails.includes(email)) {
    return {
      ok: false,
      status: 401,
      code: "INVALID_ADMIN_CREDENTIALS",
      error: "Invalid email or password.",
    };
  }

  try {
    const verifier = testCredentialVerifier ?? defaultVerifyWithSupabase;
    const verifiedAdmin = await verifier(email, password);
    if (
      !verifiedAdmin ||
      !allowedEmails.includes(verifiedAdmin.email.trim().toLowerCase())
    ) {
      return {
        ok: false,
        status: 401,
        code: "INVALID_ADMIN_CREDENTIALS",
        error: "Invalid email or password.",
      };
    }

    return {
      ok: true,
      admin: {
        sub: verifiedAdmin.sub,
        email: verifiedAdmin.email.trim().toLowerCase(),
        name: verifiedAdmin.name.trim() || email.split("@")[0] || "Admin",
        avatar_url: verifiedAdmin.avatar_url ?? null,
        role:
          typeof verifiedAdmin.role === "string" && verifiedAdmin.role.trim()
            ? verifiedAdmin.role.trim()
            : DEFAULT_ADMIN_ROLE,
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message === "SUPABASE_ENV_MISSING") {
      console.warn(
        "[adminAuth] NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not configured."
      );
      return {
        ok: false,
        status: 503,
        code: "ADMIN_AUTH_UNCONFIGURED",
        error: "Admin sign-in is currently unavailable.",
      };
    }
    return {
      ok: false,
      status: 401,
      code: "INVALID_ADMIN_CREDENTIALS",
      error: "Invalid email or password.",
    };
  }
}

export function createAdminSessionToken(admin: AdminSessionUser): string {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET is not configured.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    sub: admin.sub,
    email: admin.email.trim().toLowerCase(),
    name: admin.name,
    avatar_url: admin.avatar_url ?? null,
    role: "admin",
    display_role:
      typeof admin.role === "string" && admin.role.trim()
        ? admin.role.trim()
        : DEFAULT_ADMIN_ROLE,
    iat: nowSec,
    exp: nowSec + ADMIN_SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sigB64 = createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sigB64}`;
}

export function verifyAdminSessionToken(
  token: string | null | undefined
): AdminSessionUser | null {
  if (!token || typeof token !== "string") return null;
  const secret = getSigningSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSigB64 = createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  const sigBuf = Buffer.from(sigB64, "utf8");
  const expectedBuf = Buffer.from(expectedSigB64, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<AdminSessionPayload>;
    if (parsed.role !== "admin") return null;
    if (
      typeof parsed.sub !== "string" ||
      !parsed.sub.trim() ||
      typeof parsed.email !== "string" ||
      !parsed.email.trim()
    ) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== "number" || parsed.exp <= nowSec) return null;
    const normalizedEmail = parsed.email.trim().toLowerCase();
    if (!isAdminEmailAllowed(normalizedEmail)) return null;
    return {
      sub: parsed.sub,
      email: normalizedEmail,
      name:
        typeof parsed.name === "string" && parsed.name.trim()
          ? parsed.name.trim()
          : parsed.email.split("@")[0] || "Admin",
      avatar_url:
        typeof parsed.avatar_url === "string" && parsed.avatar_url.trim()
          ? parsed.avatar_url.trim()
          : null,
      role:
        typeof parsed.display_role === "string" && parsed.display_role.trim()
          ? parsed.display_role.trim()
          : DEFAULT_ADMIN_ROLE,
    };
  } catch {
    return null;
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
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function getAdminSession(request: Request): AdminSessionUser | null {
  const token = extractCookieValue(
    request.headers.get("cookie"),
    ADMIN_SESSION_COOKIE
  );
  return verifyAdminSessionToken(token);
}

export function isAdminRequestAuthenticated(request: Request): boolean {
  return Boolean(getAdminSession(request));
}

export function requireAdminAuth(
  request: Request
):
  | { session: AdminSessionUser; response: null }
  | { session: null; response: Response } {
  const session = getAdminSession(request);
  if (session) {
    return { session, response: null };
  }
  return {
    session: null,
    response: apiError(
      "Admin authentication is required to access this endpoint.",
      "ADMIN_UNAUTHORIZED",
      401
    ),
  };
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
