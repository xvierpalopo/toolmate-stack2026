import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  parseJsonBody,
} from "@/lib/supabase";
import { isValidUserRole } from "@/lib/auth";
import type { Profile, UserRole } from "@/types/database";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export async function POST(request: Request) {
  try {
    const token = extractBearerToken(request);
    if (!token) {
      return apiError(
        "Missing Authorization Bearer token.",
        "UNAUTHORIZED",
        401
      );
    }

    const body = (await parseJsonBody(request)) ?? {};
    const admin = createSupabaseAdmin();

    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return apiError(
        "Invalid or expired authentication session.",
        "INVALID_TOKEN",
        401
      );
    }

    const authUser = userData.user;
    const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
    const email = (authUser.email || "").trim().toLowerCase();
    if (!email) {
      return apiError(
        "Authenticated user does not have an email address.",
        "MISSING_EMAIL",
        400
      );
    }

    const rawRole = body.role ?? meta.role ?? "homeowner";
    const role: UserRole = isValidUserRole(rawRole) ? rawRole : "homeowner";

    const rawFullName =
      typeof body.full_name === "string" && body.full_name.trim()
        ? body.full_name.trim()
        : typeof meta.full_name === "string" && meta.full_name.trim()
          ? meta.full_name.trim()
          : email.split("@")[0] || "ToolMate User";
    const fullName = rawFullName.slice(0, 100);

    const rawPhone =
      typeof body.phone === "string" && body.phone.trim()
        ? body.phone.trim().slice(0, 32)
        : typeof meta.phone === "string" && meta.phone.trim()
          ? meta.phone.trim().slice(0, 32)
          : null;

    const nowIso = new Date().toISOString();
    const consentAt =
      typeof body.consent_at === "string" && body.consent_at.trim()
        ? body.consent_at.trim()
        : typeof meta.consent_at === "string" && meta.consent_at.trim()
          ? meta.consent_at.trim()
          : nowIso;

    const { data: profile, error: upsertErr } = await admin
      .from("profiles")
      .upsert(
        {
          id: authUser.id,
          role,
          full_name: fullName,
          email,
          phone: rawPhone,
          consent_at: consentAt,
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();

    if (upsertErr || !profile) {
      return apiError(
        upsertErr?.message || "Failed to sync user profile.",
        "PROFILE_SYNC_FAILED",
        500
      );
    }

    return apiOk(profile as Profile, 200);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to sync user profile.";
    return apiError(message, "PROFILE_SYNC_FAILED", 500);
  }
}
