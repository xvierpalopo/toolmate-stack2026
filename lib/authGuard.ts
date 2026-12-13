import type { SupabaseClient, User } from "@supabase/supabase-js";
import { apiError } from "@/lib/supabase";
import {
  isPilotAccountId,
  isPilotProfileId,
  isPilotTechnicianId,
  isPilotTechnicianRow,
} from "@/lib/demoPilot";
import type { Booking } from "@/types/database";

export type BookingParticipantRole = "homeowner" | "technician" | "participant";

export interface OptionalAuthResult {
  user: User | null;
  response: Response | null;
}

const AUTH_REQUIRED_MSG = "Please sign in to access this account.";
const DEMO_ONLY_ACTION_MSG =
  "Instant demo payment is only available in Demo Mode. Please complete your payment through checkout.";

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

/**
 * Enforces that anonymous (Demo Mode) requests only target pilot account resources.
 * Any non-pilot resource returns HTTP 401 AUTH_REQUIRED.
 */
export function assertAnonymousPilotScope(scope: {
  profileId?: string | null;
  technicianId?: string | null;
  anyPilotId?: string | null;
}): Response | null {
  const hasAnyKey =
    scope.profileId !== undefined ||
    scope.technicianId !== undefined ||
    scope.anyPilotId !== undefined;
  if (!hasAnyKey) {
    return apiError(AUTH_REQUIRED_MSG, "AUTH_REQUIRED", 401);
  }
  if (scope.anyPilotId !== undefined && !isPilotAccountId(scope.anyPilotId)) {
    return apiError(AUTH_REQUIRED_MSG, "AUTH_REQUIRED", 401);
  }
  if (scope.profileId !== undefined && !isPilotProfileId(scope.profileId)) {
    return apiError(AUTH_REQUIRED_MSG, "AUTH_REQUIRED", 401);
  }
  if (
    scope.technicianId !== undefined &&
    !isPilotTechnicianId(scope.technicianId)
  ) {
    return apiError(AUTH_REQUIRED_MSG, "AUTH_REQUIRED", 401);
  }
  return null;
}

export function assertAnonymousRequestPilotScope(
  requestRow: { homeowner_id?: string | null } | null | undefined
): Response | null {
  return assertAnonymousPilotScope({
    profileId: requestRow?.homeowner_id ?? null,
  });
}

export function assertAnonymousTechnicianPilotScope(
  tech: { id?: string | null; user_id?: string | null } | null | undefined
): Response | null {
  if (!isPilotTechnicianRow(tech)) {
    return apiError(AUTH_REQUIRED_MSG, "AUTH_REQUIRED", 401);
  }
  return null;
}

export async function assertAnonymousBookingPilotScope(
  admin: SupabaseClient,
  booking: Pick<Booking, "request_id" | "technician_id">
): Promise<Response | null> {
  if (!isPilotTechnicianId(booking.technician_id)) {
    return apiError(AUTH_REQUIRED_MSG, "AUTH_REQUIRED", 401);
  }

  const { data, error } = await admin
    .from("service_requests")
    .select("id, homeowner_id")
    .eq("id", booking.request_id)
    .maybeSingle();

  if (error) {
    return apiError(
      "Failed to verify booking access.",
      "DB_QUERY_FAILED",
      500
    );
  }

  if (data && !isPilotProfileId(String(data.homeowner_id))) {
    return apiError(AUTH_REQUIRED_MSG, "AUTH_REQUIRED", 401);
  }

  return null;
}

/**
 * Blocks instant demo payment actions for non-pilot actors or non-pilot requests.
 */
export function assertDemoOnlyPilotActorAndRequest(
  authUser: User | null,
  homeownerId: string | null | undefined
): Response | null {
  if (authUser && !isPilotProfileId(authUser.id)) {
    return apiError(DEMO_ONLY_ACTION_MSG, "DEMO_ONLY_ACTION", 403);
  }
  if (!isPilotProfileId(homeownerId)) {
    return apiError(DEMO_ONLY_ACTION_MSG, "DEMO_ONLY_ACTION", 403);
  }
  return null;
}

/**
 * Blocks instant demo payment actions on bookings unless both actor and booking belong to pilot accounts.
 */
export async function assertDemoOnlyPilotBookingAction(
  admin: SupabaseClient,
  authUser: User | null,
  booking: Pick<Booking, "request_id" | "technician_id">
): Promise<Response | null> {
  if (authUser && !isPilotProfileId(authUser.id)) {
    return apiError(DEMO_ONLY_ACTION_MSG, "DEMO_ONLY_ACTION", 403);
  }
  if (!isPilotTechnicianId(booking.technician_id)) {
    return apiError(DEMO_ONLY_ACTION_MSG, "DEMO_ONLY_ACTION", 403);
  }

  const { data, error } = await admin
    .from("service_requests")
    .select("id, homeowner_id")
    .eq("id", booking.request_id)
    .maybeSingle();

  if (error) {
    return apiError(
      "Failed to verify booking payment eligibility.",
      "DB_QUERY_FAILED",
      500
    );
  }

  if (data && !isPilotProfileId(String(data.homeowner_id))) {
    return apiError(DEMO_ONLY_ACTION_MSG, "DEMO_ONLY_ACTION", 403);
  }

  return null;
}
