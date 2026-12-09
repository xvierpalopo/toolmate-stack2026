import type { SupabaseClient, User } from "@supabase/supabase-js";
import { apiError } from "@/lib/supabase";
import type { Booking } from "@/types/database";

export type BookingParticipantRole = "homeowner" | "technician" | "participant";

export interface OptionalAuthResult {
  user: User | null;
  response: Response | null;
}

/**
 * Extracts a Bearer token from the Authorization header when present.
 * Distinguishes absent headers (Demo Mode) from malformed headers (401).
 */
export function extractBearerToken(request: Request): {
  hasAuthHeader: boolean;
  token: string | null;
} {
  const header = request.headers.get("authorization");
  if (!header || !header.trim()) {
    return { hasAuthHeader: false, token: null };
  }

  const match = header.trim().match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim() || null;
  return { hasAuthHeader: true, token };
}

/**
 * Verifies `Authorization: Bearer <token>` when provided.
 * - No Authorization header: passes through with `{ user: null, response: null }` for 1-tap Demo Mode.
 * - Malformed/invalid/expired token: returns HTTP 401.
 */
export async function resolveOptionalAuth(
  request: Request,
  admin: SupabaseClient
): Promise<OptionalAuthResult> {
  const { hasAuthHeader, token } = extractBearerToken(request);
  if (!hasAuthHeader) {
    return { user: null, response: null };
  }

  if (!token) {
    return {
      user: null,
      response: apiError(
        "Invalid Authorization header. Expected Bearer token.",
        "UNAUTHORIZED",
        401
      ),
    };
  }

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) {
    return {
      user: null,
      response: apiError(
        "Invalid or expired authentication session.",
        "INVALID_TOKEN",
        401
      ),
    };
  }

  return { user: data.user, response: null };
}

/**
 * Verifies that `authUserId` owns the `technicians` row for `technicianId`.
 */
export async function assertTechnicianOwner(
  admin: SupabaseClient,
  technicianId: string,
  authUserId: string
): Promise<Response | null> {
  const { data, error } = await admin
    .from("technicians")
    .select("id, user_id")
    .eq("id", technicianId)
    .maybeSingle();

  if (error) {
    return apiError(
      "Failed to verify technician ownership.",
      "DB_QUERY_FAILED",
      500
    );
  }

  if (!data || data.user_id !== authUserId) {
    return apiError(
      "You do not have permission to access or modify this technician resource.",
      "FORBIDDEN",
      403
    );
  }

  return null;
}

/**
 * Verifies that `authUserId` owns the `service_requests` row for `requestId`.
 */
export async function assertHomeownerRequestOwner(
  admin: SupabaseClient,
  requestId: string,
  authUserId: string
): Promise<Response | null> {
  const { data, error } = await admin
    .from("service_requests")
    .select("id, homeowner_id")
    .eq("id", requestId)
    .maybeSingle();

  if (error) {
    return apiError(
      "Failed to verify homeowner ownership.",
      "DB_QUERY_FAILED",
      500
    );
  }

  if (!data || data.homeowner_id !== authUserId) {
    return apiError(
      "You do not have permission to access or modify this booking.",
      "FORBIDDEN",
      403
    );
  }

  return null;
}

/**
 * Verifies that `authUserId` is the required participant (`homeowner`, `technician`,
 * or either `participant`) on the given booking.
 */
export async function assertBookingParticipant(
  admin: SupabaseClient,
  booking: Pick<Booking, "request_id" | "technician_id">,
  authUserId: string,
  requiredRole: BookingParticipantRole
): Promise<Response | null> {
  if (requiredRole === "homeowner") {
    return assertHomeownerRequestOwner(admin, booking.request_id, authUserId);
  }

  if (requiredRole === "technician") {
    return assertTechnicianOwner(admin, booking.technician_id, authUserId);
  }

  const [reqRes, techRes] = await Promise.all([
    admin
      .from("service_requests")
      .select("id, homeowner_id")
      .eq("id", booking.request_id)
      .maybeSingle(),
    admin
      .from("technicians")
      .select("id, user_id")
      .eq("id", booking.technician_id)
      .maybeSingle(),
  ]);

  if (reqRes.error || techRes.error) {
    return apiError(
      "Failed to verify booking participant ownership.",
      "DB_QUERY_FAILED",
      500
    );
  }

  const isHomeowner = reqRes.data?.homeowner_id === authUserId;
  const isTechnician = techRes.data?.user_id === authUserId;

  if (!isHomeowner && !isTechnician) {
    return apiError(
      "You do not have permission to access this booking.",
      "FORBIDDEN",
      403
    );
  }

  return null;
}
