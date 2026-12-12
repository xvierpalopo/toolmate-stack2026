import { apiError, apiOk, parseJsonBody } from "@/lib/supabase";
import {
  DEFAULT_ADMIN_ROLE,
  buildAdminClearCookieHeader,
  buildAdminSetCookieHeader,
  createAdminSessionToken,
  getAdminSession,
  verifyAdminCredentials,
} from "@/lib/adminAuth";
import {
  buildRateLimitResponse,
  checkRateLimit,
  getClientIp,
  recordRateLimitHit,
  resetRateLimit,
} from "@/lib/rateLimit";

const ADMIN_AUTH_MAX_FAILURES = 5;
const ADMIN_AUTH_WINDOW_MS = 15 * 60 * 1000;

export async function GET(request: Request) {
  const admin = getAdminSession(request);
  return apiOk(
    admin
      ? {
          authenticated: true,
          admin: {
            ...admin,
            role: admin.role || DEFAULT_ADMIN_ROLE,
          },
        }
      : { authenticated: false },
    200
  );
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rateKey = `admin-auth:${ip}`;
  const preCheck = checkRateLimit(rateKey, ADMIN_AUTH_MAX_FAILURES);
  if (!preCheck.allowed) {
    return buildRateLimitResponse(
      preCheck.retryAfterSeconds,
      "Too many failed sign-in attempts. Please wait a few minutes before trying again."
    );
  }

  const body = await parseJsonBody(request);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  const verified = await verifyAdminCredentials(email, password);
  if (!verified.ok) {
    if (verified.status === 401) {
      recordRateLimitHit(rateKey, ADMIN_AUTH_WINDOW_MS);
    }
    return apiError(verified.error, verified.code, verified.status);
  }

  resetRateLimit(rateKey);
  const normalizedAdmin = {
    ...verified.admin,
    role: verified.admin.role || DEFAULT_ADMIN_ROLE,
  };
  const token = createAdminSessionToken(normalizedAdmin);
  const res = apiOk(
    {
      authenticated: true,
      admin: normalizedAdmin,
    },
    200
  );
  res.headers.set("Set-Cookie", buildAdminSetCookieHeader(token));
  return res;
}

export async function DELETE() {
  const res = apiOk({ authenticated: false }, 200);
  res.headers.set("Set-Cookie", buildAdminClearCookieHeader());
  return res;
}
