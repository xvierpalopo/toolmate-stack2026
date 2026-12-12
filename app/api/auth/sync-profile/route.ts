import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  isValidTradeCategory,
  parseJsonBody,
} from "@/lib/supabase";
import { isValidUserRole } from "@/lib/auth";
import { DEPOK_PILOT_CENTER, SERVICE_HUB_PRESETS } from "@/lib/geo";
import {
  DEFAULT_TECH_RADIUS_KM,
  normalizeServiceRadiusKm,
} from "@/lib/technicianLocation";
import type { Profile, TradeCategory, UserRole } from "@/types/database";

const DEFAULT_SPECIALTY: Record<TradeCategory, string> = {
  ac: "AC Specialist",
  plumbing: "Plumbing Specialist",
  electrical: "Electrical Specialist",
};

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

function resolveCoordsForArea(area: string): { lat: number; lng: number } {
  const lower = area.toLowerCase();
  const matched = SERVICE_HUB_PRESETS.find(
    (preset) =>
      lower.includes(preset.hubName.toLowerCase()) ||
      lower.includes(preset.area.toLowerCase())
  );
  return matched ? matched.coords : DEPOK_PILOT_CENTER;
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

    let technicianRecord: {
      id: string;
      is_verified: boolean;
      trade_category: TradeCategory;
      specialty: string;
      area: string;
      verification_status?: string;
      rejection_reason?: string | null;
    } | null = null;

    if (role === "technician") {
      const rawTrade =
        typeof body.trade_category === "string"
          ? body.trade_category
          : typeof meta.trade_category === "string"
            ? meta.trade_category
            : "ac";
      const tradeCategory: TradeCategory = isValidTradeCategory(rawTrade)
        ? rawTrade
        : "ac";
      const serviceArea =
        typeof body.area_label === "string" && body.area_label.trim()
          ? body.area_label.trim().slice(0, 80)
          : typeof body.service_area === "string" && body.service_area.trim()
            ? body.service_area.trim().slice(0, 80)
            : typeof meta.area_label === "string" && meta.area_label.trim()
              ? meta.area_label.trim().slice(0, 80)
              : typeof meta.service_area === "string" && meta.service_area.trim()
                ? meta.service_area.trim().slice(0, 80)
                : "Kukusan, Depok";
      const specialty =
        typeof body.specialty === "string" && body.specialty.trim()
          ? body.specialty.trim().slice(0, 80)
          : typeof meta.specialty === "string" && meta.specialty.trim()
            ? meta.specialty.trim().slice(0, 80)
            : DEFAULT_SPECIALTY[tradeCategory];

      const rawCoordsObj =
        body.base_coords && typeof body.base_coords === "object"
          ? (body.base_coords as Record<string, unknown>)
          : meta.base_coords && typeof meta.base_coords === "object"
            ? (meta.base_coords as Record<string, unknown>)
            : null;
      const bodyLat = Number(body.lat ?? rawCoordsObj?.lat);
      const bodyLng = Number(body.lng ?? rawCoordsObj?.lng);
      const explicitCoords =
        Number.isFinite(bodyLat) &&
        Number.isFinite(bodyLng) &&
        bodyLat >= -90 &&
        bodyLat <= 90 &&
        bodyLng >= -180 &&
        bodyLng <= 180
          ? { lat: bodyLat, lng: bodyLng }
          : null;

      const serviceRadiusKm = normalizeServiceRadiusKm(
        body.service_radius_km ?? meta.service_radius_km,
        DEFAULT_TECH_RADIUS_KM
      );
      const avatarUrl =
        typeof body.avatar_url === "string" && body.avatar_url.trim()
          ? body.avatar_url.trim()
          : typeof meta.avatar_url === "string" && meta.avatar_url.trim()
            ? meta.avatar_url.trim()
            : undefined;

      const { data: existingTech } = await admin
        .from("technicians")
        .select(
          "id, is_verified, trade_category, specialty, area, verification_profile"
        )
        .eq("user_id", authUser.id)
        .maybeSingle();

      if (existingTech) {
        const shouldPatchBase =
          Boolean(explicitCoords) ||
          body.service_radius_km !== undefined ||
          body.area_label !== undefined ||
          body.avatar_url !== undefined;

        if (shouldPatchBase) {
          const existingProfile =
            existingTech.verification_profile &&
            typeof existingTech.verification_profile === "object"
              ? (existingTech.verification_profile as Record<string, unknown>)
              : {};
          await admin
            .from("technicians")
            .update({
              ...(explicitCoords
                ? { location: `POINT(${explicitCoords.lng} ${explicitCoords.lat})` }
                : {}),
              ...(body.area_label || body.service_area
                ? { area: serviceArea }
                : {}),
              verification_profile: {
                ...existingProfile,
                service_radius_km: serviceRadiusKm,
                ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
              },
            })
            .eq("id", existingTech.id);
        }

        const vpObj =
          existingTech.verification_profile &&
          typeof existingTech.verification_profile === "object"
            ? (existingTech.verification_profile as Record<string, unknown>)
            : {};

        technicianRecord = {
          id: String(existingTech.id),
          is_verified: Boolean(existingTech.is_verified),
          trade_category: isValidTradeCategory(existingTech.trade_category)
            ? existingTech.trade_category
            : tradeCategory,
          specialty: String(existingTech.specialty || specialty),
          area: String(
            body.area_label || body.service_area || existingTech.area || serviceArea
          ),
          verification_status:
            typeof vpObj.verification_status === "string"
              ? vpObj.verification_status
              : existingTech.is_verified
                ? "APPROVED"
                : "PENDING_REVIEW",
          rejection_reason:
            typeof vpObj.rejection_reason === "string"
              ? vpObj.rejection_reason
              : null,
        };
      } else {
        const coords = explicitCoords ?? resolveCoordsForArea(serviceArea);
        const { data: insertedTech } = await admin
          .from("technicians")
          .insert({
            user_id: authUser.id,
            trade_category: tradeCategory,
            is_verified: false,
            rating: 5.0,
            location: `POINT(${coords.lng} ${coords.lat})`,
            base_inspection_fee: 35000,
            specialty,
            area: serviceArea,
            jobs_count: 0,
            weekly_hours: "Mon–Sat · 08:00 – 18:00",
            verification_profile: {
              service_radius_km: serviceRadiusKm,
              ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
            },
          })
          .select("id, is_verified, trade_category, specialty, area")
          .single();

        if (insertedTech) {
          technicianRecord = {
            id: String(insertedTech.id),
            is_verified: Boolean(insertedTech.is_verified),
            trade_category: isValidTradeCategory(insertedTech.trade_category)
              ? insertedTech.trade_category
              : tradeCategory,
            specialty: String(insertedTech.specialty || specialty),
            area: String(insertedTech.area || serviceArea),
          };
        }
      }
    }

    return apiOk(
      {
        ...(profile as Profile),
        ...(technicianRecord
          ? {
              technician: technicianRecord,
              technician_id: technicianRecord.id,
            }
          : {}),
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to sync user profile.";
    return apiError(message, "PROFILE_SYNC_FAILED", 500);
  }
}
