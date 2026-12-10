import { apiError, apiOk, parseJsonBody } from "@/lib/supabase";
import {
  buildAdminClearCookieHeader,
  buildAdminSetCookieHeader,
  createAdminSessionToken,
  getConfiguredAdminPin,
  isAdminRequestAuthenticated,
  verifyAdminPin,
} from "@/lib/adminAuth";

export async function GET(request: Request) {
  const authenticated = isAdminRequestAuthenticated(request);
  const { isSandboxFallback } = getConfiguredAdminPin();
  return apiOk(
    {
      authenticated,
      mode: isSandboxFallback ? "sandbox_pin" : "env_pin",
    },
    200
  );
}

export async function POST(request: Request) {
  const body = await parseJsonBody(request);
  const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

  if (!pin || !verifyAdminPin(pin)) {
    return apiError(
      "Incorrect admin access PIN. Please try again.",
      "INVALID_ADMIN_PIN",
      401
    );
  }

  const token = createAdminSessionToken();
  const { isSandboxFallback } = getConfiguredAdminPin();
  const res = apiOk(
    {
      authenticated: true,
      mode: isSandboxFallback ? "sandbox_pin" : "env_pin",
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
