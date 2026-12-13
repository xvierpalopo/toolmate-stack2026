import { apiError, apiOk, parseJsonBody, supabase } from "@/lib/supabase";
import { validateForgotPasswordInput } from "@/lib/auth";
import {
  buildRateLimitResponse,
  consumeRateLimit,
  getClientIp,
} from "@/lib/rateLimit";

const FORGOT_PASSWORD_IP_LIMIT = 5;
const FORGOT_PASSWORD_EMAIL_LIMIT = 3;
const FORGOT_PASSWORD_WINDOW_MS = 15 * 60 * 1000;
const CANONICAL_SITE_URL = "https://toolmate-stack2026.vercel.app";

function resolvePasswordResetRedirectUrl(): string {
  const envSite = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envSite) {
    try {
      const parsed = new URL(envSite);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return `${parsed.origin}/auth/reset-password`;
      }
    } catch {
      // Fall through to canonical site URL
    }
  }
  return `${CANONICAL_SITE_URL}/auth/reset-password`;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = consumeRateLimit(
    `forgot-password:ip:${ip}`,
    FORGOT_PASSWORD_IP_LIMIT,
    FORGOT_PASSWORD_WINDOW_MS
  );
  if (!ipLimit.allowed) {
    return buildRateLimitResponse(
      ipLimit.retryAfterSeconds,
      "Too many password reset requests. Please wait a few minutes and try again."
    );
  }

  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const emailRaw = typeof body.email === "string" ? body.email : "";
    const validation = validateForgotPasswordInput({ email: emailRaw });
    if (!validation.ok || !validation.data) {
      return apiError(
        validation.error || "Enter a valid email address.",
        "INVALID_EMAIL",
        400
      );
    }

    const { email } = validation.data;
    const emailLimit = consumeRateLimit(
      `forgot-password:email:${email}`,
      FORGOT_PASSWORD_EMAIL_LIMIT,
      FORGOT_PASSWORD_WINDOW_MS
    );
    if (!emailLimit.allowed) {
      return buildRateLimitResponse(
        emailLimit.retryAfterSeconds,
        "Too many password reset requests for this email. Please wait a few minutes and try again."
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    const hasSupabase =
      Boolean(supabaseUrl && supabaseAnonKey) &&
      !supabaseUrl.includes("placeholder.supabase.co");

    let delivery: "supabase_auth" | "pending_resend_integration" =
      "pending_resend_integration";

    if (hasSupabase) {
      try {
        const redirectTo = resolvePasswordResetRedirectUrl();
        await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        delivery = "supabase_auth";
      } catch {
        // Non-enumerating response: never reveal whether an email exists.
      }
    }

    return apiOk(
      {
        accepted: true,
        delivery,
      },
      200
    );
  } catch {
    return apiError(
      "Unable to process password reset request.",
      "FORGOT_PASSWORD_FAILED",
      500
    );
  }
}
