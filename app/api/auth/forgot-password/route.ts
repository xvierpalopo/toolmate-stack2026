import { apiError, apiOk, parseJsonBody, supabase } from "@/lib/supabase";
import { validateForgotPasswordInput } from "@/lib/auth";

export async function POST(request: Request) {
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
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    const hasSupabase =
      Boolean(supabaseUrl && supabaseAnonKey) &&
      !supabaseUrl.includes("placeholder.supabase.co");

    let delivery: "supabase_auth" | "pending_resend_integration" =
      "pending_resend_integration";

    if (hasSupabase) {
      try {
        const origin = request.headers.get("origin") || "";
        const redirectTo = origin ? `${origin}/` : undefined;
        // TODO(resend): wire custom Resend transactional reset email template here.
        await supabase.auth.resetPasswordForEmail(
          email,
          redirectTo ? { redirectTo } : undefined
        );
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
