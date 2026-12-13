import {
  ACTIVE_BOOKING_STATUSES,
  AUTO_RELEASE_HOURS,
  BOOKING_EXPIRY_MINUTES,
  LEGACY_ACTIVE_BOOKING_STATUSES,
  TRAVEL_BUFFER_MINUTES,
  apiError,
  apiOk,
  createSupabaseAdmin,
  formatSlotRangeWib,
  isIntervalOverlapWithBuffer,
  isPgUniqueViolation,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  deriveMaskedArea,
  maskBookingAddressForRole,
} from "@/lib/bookingPrivacy";
import {
  assertAnonymousBookingPilotScope,
  assertAnonymousPilotScope,
  assertAnonymousRequestPilotScope,
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import { isPilotProfileId, isPilotTechnicianRow } from "@/lib/demoPilot";
import { resolveTechnicianVerification } from "@/lib/technicianTrust";
import { ONLINE_CONSULT_FEE_IDR } from "@/lib/consultSafety";
import {
  isConsultCreditEligible,
  releaseConsultCreditReservation,
  stripClientControlledTriageFields,
} from "@/lib/consultDefaults";
import { evaluateDeterministicSafety } from "@/lib/safetyRules";
import {
  isRealAuthenticatedUser,
  isSlotPassedWib,
} from "@/lib/scheduleConfig";
import type {
  AvailabilitySlot,
  Booking,
  EscrowTransaction,
  ServiceRequest,
  UserRole,
} from "@/types/database";

type BookingPatchAction =
  | "accept"
  | "decline"
  | "expire"
  | "rebook"
  | "mark_complete"
  | "cancel_unpaid";

const VALID_PATCH_ACTIONS: readonly BookingPatchAction[] = [
  "accept",
  "decline",
  "expire",
  "rebook",
  "mark_complete",
  "cancel_unpaid",
];

const ALL_ACTIVE_STATUSES = [
  ...ACTIVE_BOOKING_STATUSES,
  ...LEGACY_ACTIVE_BOOKING_STATUSES,
];

function sanitizeIssueReportForRole(
  issueReport: Booking["issue_report"],
  role: UserRole
): Booking["issue_report"] {
  if (!issueReport || typeof issueReport !== "object" || Array.isArray(issueReport)) {
    return issueReport;
  }

  const forbiddenChannel =
    role === "technician" ? "support_homeowner" : "support_technician";
  const nextReport: Booking["issue_report"] = { ...issueReport };

  if (Array.isArray(issueReport.order_chat)) {
    nextReport.order_chat = issueReport.order_chat
      .filter((entry) => {
        if (!entry || typeof entry !== "object") return false;
        const ch = (entry as { channel?: unknown }).channel;
        return ch !== forbiddenChannel;
      })
      .map((entry) => {
        const copy = { ...(entry as unknown as Record<string, unknown>) };
        delete copy.sender_email;
        return copy as unknown as NonNullable<
          Booking["issue_report"]
        >["order_chat"] extends Array<infer T> | undefined
          ? T
          : never;
      });
  }

  if (
    issueReport.admin_mediation &&
    typeof issueReport.admin_mediation === "object" &&
    Array.isArray(issueReport.admin_mediation.notes)
  ) {
    nextReport.admin_mediation = {
      ...issueReport.admin_mediation,
      notes: issueReport.admin_mediation.notes.filter((note) => {
        if (!note || typeof note !== "object") return false;
        return note.channel !== forbiddenChannel;
      }),
    };
  }

  return nextReport;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const role = url.searchParams.get("role")?.trim();
    const userId = url.searchParams.get("userId")?.trim();

    if (role !== "homeowner" && role !== "technician") {
      return apiError(
        "Invalid or missing role parameter. Expected 'homeowner' or 'technician'.",
        "INVALID_ROLE",
        400
      );
    }

    if (!isValidUuid(userId)) {
      return apiError(
        "Invalid or missing userId parameter. Expected a valid UUID.",
        "INVALID_USER_ID",
        400
      );
    }

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    const typedRole: UserRole = role;
    let bookings: Booking[] = [];

    if (typedRole === "homeowner") {
      if (authUser) {
        if (userId !== authUser.id) {
          return apiError(
            "You do not have permission to access another homeowner's bookings.",
            "FORBIDDEN",
            403
          );
        }
      } else {
        const anonBlocked = assertAnonymousPilotScope({ profileId: userId });
        if (anonBlocked) return anonBlocked;
      }

      const { data: requests, error: reqErr } = await admin
        .from("service_requests")
        .select("id")
        .eq("homeowner_id", userId);

      if (reqErr) {
        return apiError(
          "Failed to query homeowner service requests.",
          "DB_QUERY_FAILED",
          500
        );
      }

      const requestIds = (requests ?? []).map((r) => String(r.id));
      if (requestIds.length === 0) {
        return apiOk([], 200);
      }

      const { data: bookingRows, error: bookingErr } = await admin
        .from("bookings")
        .select("*")
        .in("request_id", requestIds)
        .order("created_at", { ascending: false });

      if (bookingErr) {
        return apiError(
          "Failed to load homeowner bookings.",
          "DB_QUERY_FAILED",
          500
        );
      }
      bookings = (bookingRows ?? []) as Booking[];
    } else {
      const { data: techRows, error: techErr } = await admin
        .from("technicians")
        .select("id, user_id")
        .or(`user_id.eq.${userId},id.eq.${userId}`);

      if (techErr) {
        return apiError(
          "Failed to query technician profile.",
          "DB_QUERY_FAILED",
          500
        );
      }

      if (authUser) {
        if (
          userId !== authUser.id &&
          !(techRows ?? []).some((t) => String(t.user_id) === authUser.id)
        ) {
          return apiError(
            "You do not have permission to access another technician's bookings.",
            "FORBIDDEN",
            403
          );
        }
      } else if ((techRows ?? []).length === 0) {
        const anonBlocked = assertAnonymousPilotScope({ anyPilotId: userId });
        if (anonBlocked) return anonBlocked;
      } else if ((techRows ?? []).some((t) => !isPilotTechnicianRow(t))) {
        return apiError(
          "Please sign in to access this account.",
          "AUTH_REQUIRED",
          401
        );
      }

      const techIds = (techRows ?? []).map((t) => String(t.id));
      if (techIds.length === 0) {
        return apiOk([], 200);
      }

      const { data: bookingRows, error: bookingErr } = await admin
        .from("bookings")
        .select("*")
        .in("technician_id", techIds)
        .order("created_at", { ascending: false });

      if (bookingErr) {
        return apiError(
          "Failed to load technician bookings.",
          "DB_QUERY_FAILED",
          500
        );
      }
      bookings = (bookingRows ?? []) as Booking[];
    }

    if (bookings.length === 0) {
      return apiOk([], 200);
    }

    const bookingIds = bookings.map((b) => b.id);
    const requestIds = Array.from(new Set(bookings.map((b) => b.request_id)));
    const techIds = Array.from(new Set(bookings.map((b) => b.technician_id)));
    const slotIds = Array.from(new Set(bookings.map((b) => b.slot_id)));

    const [requestsRes, techsRes, slotsRes, escrowRes] = await Promise.all([
      admin.from("service_requests").select("*").in("id", requestIds),
      admin
        .from("technicians")
        .select("*, profiles!inner(id, full_name, email, phone)")
        .in("id", techIds),
      admin
        .from("availability_slots")
        .select(
          "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
        )
        .in("id", slotIds),
      admin
        .from("escrow_transactions")
        .select("*")
        .in("booking_id", bookingIds)
        .order("updated_at", { ascending: false }),
    ]);

    const requestMap = new Map<string, ServiceRequest>();
    for (const r of (requestsRes.data ?? []) as ServiceRequest[]) {
      requestMap.set(r.id, r);
    }

    const techMap = new Map<string, Record<string, unknown>>();
    for (const t of (techsRes.data ?? []) as Array<Record<string, unknown>>) {
      const profile = t.profiles as
        | { id: string; full_name: string; email: string; phone: string | null }
        | undefined;
      const trust = resolveTechnicianVerification(
        String(t.id),
        typeof t.verification_tier === "number" ? t.verification_tier : null,
        t.verification_profile,
        typeof t.area === "string" ? t.area : null,
        typeof t.jobs_count === "number" ? t.jobs_count : null
      );
      techMap.set(String(t.id), {
        id: String(t.id),
        user_id: String(t.user_id),
        full_name: profile?.full_name ?? "Technician",
        email: profile?.email ?? "",
        phone: profile?.phone ?? null,
        trade_category: t.trade_category,
        is_verified: Boolean(t.is_verified),
        verification_tier: trust.verification_tier,
        verification_profile: trust.verification_profile,
        rating: Number(t.rating ?? 5),
        base_inspection_fee: Number(t.base_inspection_fee ?? 35000),
        specialty: t.specialty ?? null,
        area: t.area ?? null,
      });
    }

    const slotMap = new Map<
      string,
      AvailabilitySlot & { label: string }
    >();
    for (const s of (slotsRes.data ?? []) as AvailabilitySlot[]) {
      slotMap.set(s.id, {
        ...s,
        label: formatSlotRangeWib(s.slot_start, s.slot_end),
      });
    }

    const escrowMap = new Map<string, EscrowTransaction[]>();
    for (const tx of (escrowRes.data ?? []) as EscrowTransaction[]) {
      const existing = escrowMap.get(tx.booking_id);
      if (existing) {
        existing.push(tx);
      } else {
        escrowMap.set(tx.booking_id, [tx]);
      }
    }

    const visibleBookings =
      !authUser && typedRole === "technician"
        ? bookings.filter((b) => {
            const req = requestMap.get(b.request_id);
            return !req || isPilotProfileId(req.homeowner_id);
          })
        : bookings;

    const enriched = visibleBookings.map((b) => {
      const txs = escrowMap.get(b.id) ?? [];
      return maskBookingAddressForRole(
        {
          ...b,
          issue_report: sanitizeIssueReportForRole(b.issue_report, typedRole),
          service_request: requestMap.get(b.request_id) ?? null,
          technician: techMap.get(b.technician_id) ?? null,
          slot: slotMap.get(b.slot_id) ?? null,
          escrow_transactions: txs,
          latest_escrow: txs[0] ?? null,
        },
        typedRole
      );
    });

    return apiOk(enriched, 200);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch bookings.";
    return apiError(message, "BOOKINGS_FETCH_FAILED", 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const idempotencyKey =
      typeof body.idempotency_key === "string"
        ? body.idempotency_key.trim()
        : "";
    if (!idempotencyKey) {
      return apiError(
        "idempotency_key is required and cannot be empty.",
        "MISSING_IDEMPOTENCY_KEY",
        400
      );
    }

    if (!isValidUuid(body.technician_id)) {
      return apiError(
        "technician_id must be a valid UUID.",
        "INVALID_TECHNICIAN_ID",
        400
      );
    }
    const technicianId = body.technician_id.trim();

    if (!isValidUuid(body.slot_id)) {
      return apiError("slot_id must be a valid UUID.", "INVALID_SLOT_ID", 400);
    }
    const slotId = body.slot_id.trim();

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;
    const realMode = isRealAuthenticatedUser(authUser);

    // 1. Idempotency check: return existing order if same idempotency_key was already processed
    const { data: existingIdempotent, error: idempErr } = await admin
      .from("bookings")
      .select("*")
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (idempErr) {
      return apiError(
        "Failed to verify idempotency key.",
        "DB_QUERY_FAILED",
        500
      );
    }

    if (existingIdempotent) {
      if (authUser) {
        const forbidden = await assertBookingParticipant(
          admin,
          existingIdempotent as Booking,
          authUser.id,
          "homeowner"
        );
        if (forbidden) return forbidden;
      } else {
        const anonBlocked = await assertAnonymousBookingPilotScope(
          admin,
          existingIdempotent as Booking
        );
        if (anonBlocked) return anonBlocked;
      }
      return apiOk(
        { ...(existingIdempotent as Booking), idempotent: true },
        200
      );
    }

    if (!authUser) {
      const techBlocked = assertAnonymousPilotScope({ technicianId });
      if (techBlocked) return techBlocked;
    }

    // 2. Verify slot exists, belongs to technician, and is not locked
    const { data: slotRow, error: slotErr } = await admin
      .from("availability_slots")
      .select(
        "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
      )
      .eq("id", slotId)
      .maybeSingle();

    if (slotErr) {
      return apiError(
        "Failed to verify availability slot.",
        "DB_QUERY_FAILED",
        500
      );
    }

    if (!slotRow) {
      return apiError("Availability slot not found.", "SLOT_NOT_FOUND", 404);
    }

    const slot = slotRow as AvailabilitySlot;
    if (slot.technician_id !== technicianId) {
      return apiError(
        "The selected slot does not belong to the specified technician.",
        "SLOT_TECHNICIAN_MISMATCH",
        400
      );
    }

    if (slot.is_locked) {
      return apiError(
        "The selected slot is already locked and unavailable for booking.",
        "SLOT_LOCKED",
        409
      );
    }

    // 3. Verify no active booking already occupies this technician + slot
    const { data: activeConflicts, error: conflictErr } = await admin
      .from("bookings")
      .select("id, status")
      .eq("technician_id", technicianId)
      .eq("slot_id", slotId)
      .in("status", ALL_ACTIVE_STATUSES);

    if (conflictErr) {
      return apiError(
        "Failed to check slot booking conflicts.",
        "DB_QUERY_FAILED",
        500
      );
    }

    if (activeConflicts && activeConflicts.length > 0) {
      return apiError(
        "The selected slot already has an active booking.",
        "SLOT_ALREADY_BOOKED",
        409
      );
    }

    // 4. Resolve or create service_request
    const requestedConsultCredit =
      Number(body.consult_credit_idr) === ONLINE_CONSULT_FEE_IDR
        ? ONLINE_CONSULT_FEE_IDR
        : 0;
    let appliedConsultCredit = 0;
    let requestId: string;
    if (body.request_id !== undefined && body.request_id !== null) {
      if (!isValidUuid(body.request_id)) {
        return apiError(
          "request_id must be a valid UUID.",
          "INVALID_REQUEST_ID",
          400
        );
      }
      const { data: reqRow, error: reqErr } = await admin
        .from("service_requests")
        .select("id, homeowner_id, ai_triage_json")
        .eq("id", body.request_id.trim())
        .maybeSingle();

      if (reqErr) {
        return apiError(
          "Failed to verify service request.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!reqRow) {
        return apiError(
          "Referenced service request not found.",
          "SERVICE_REQUEST_NOT_FOUND",
          404
        );
      }
      if (authUser) {
        if (String(reqRow.homeowner_id) !== authUser.id) {
          return apiError(
            "You do not have permission to create a booking for another homeowner's request.",
            "FORBIDDEN",
            403
          );
        }
      } else {
        const anonBlocked = assertAnonymousRequestPilotScope(reqRow);
        if (anonBlocked) return anonBlocked;
      }
      if (realMode && isSlotPassedWib(slot.slot_start, new Date(), 30)) {
        return Response.json(
          {
            ok: false,
            code: "SLOT_PASSED",
            error: {
              code: "SLOT_PASSED",
              message:
                "This time slot has already passed. Please choose an upcoming time.",
            },
          },
          { status: 409 }
        );
      }
      const reqTriage = (reqRow.ai_triage_json ?? null) as
        | ServiceRequest["ai_triage_json"]
        | null;
      if (
        requestedConsultCredit === ONLINE_CONSULT_FEE_IDR &&
        isConsultCreditEligible(reqTriage)
      ) {
        appliedConsultCredit = ONLINE_CONSULT_FEE_IDR;
      }
      requestId = String(reqRow.id);
    } else {
      const homeownerId = isValidUuid(body.homeowner_id)
        ? body.homeowner_id.trim()
        : null;
      const description =
        typeof body.description === "string" ? body.description.trim() : "";

      if (!homeownerId || !description) {
        return apiError(
          "Provide either a valid request_id, or both homeowner_id (UUID) and a non-empty description.",
          "MISSING_REQUEST_DETAILS",
          400
        );
      }

      if (authUser) {
        if (homeownerId !== authUser.id) {
          return apiError(
            "homeowner_id must match the authenticated user.",
            "FORBIDDEN",
            403
          );
        }
      } else {
        const anonBlocked = assertAnonymousPilotScope({
          profileId: homeownerId,
        });
        if (anonBlocked) return anonBlocked;
      }
      if (realMode && isSlotPassedWib(slot.slot_start, new Date(), 30)) {
        return Response.json(
          {
            ok: false,
            code: "SLOT_PASSED",
            error: {
              code: "SLOT_PASSED",
              message:
                "This time slot has already passed. Please choose an upcoming time.",
            },
          },
          { status: 409 }
        );
      }

      // Strip server-controlled consult/credit fields from client JSON
      const cleanTriage = stripClientControlledTriageFields(
        body.ai_triage_json
      );
      const clientSymptoms = Array.isArray(cleanTriage?.symptom_checklist)
        ? (cleanTriage.symptom_checklist as unknown[]).map(String)
        : [];
      const deterministicSafety = evaluateDeterministicSafety(
        clientSymptoms,
        description
      );
      let persistedTriage: Record<string, unknown> | null = cleanTriage;
      if (deterministicSafety.triggered) {
        const existingScore = Number(cleanTriage?.hazard_score ?? 0);
        const existingAlert =
          typeof cleanTriage?.safety_alert === "string"
            ? cleanTriage.safety_alert.trim()
            : "";
        persistedTriage = {
          ...(cleanTriage ?? {}),
          is_hazard: true,
          hazard_score: Math.max(
            Number.isFinite(existingScore) ? existingScore : 0,
            85
          ),
          safety_alert:
            existingAlert || deterministicSafety.forcedSafetyAlert,
          matched_safety_rules: deterministicSafety.matchedRules,
          decision_source: "deterministic_rule_override",
        };
      }
      appliedConsultCredit = 0;

      const { data: createdReq, error: createReqErr } = await admin
        .from("service_requests")
        .insert({
          homeowner_id: homeownerId,
          photo_url:
            typeof body.photo_url === "string" && body.photo_url.trim()
              ? body.photo_url.trim()
              : null,
          description,
          ai_triage_json: persistedTriage,
        })
        .select("id")
        .single();

      if (createReqErr || !createdReq) {
        return apiError(
          createReqErr?.message || "Failed to create service request.",
          "SERVICE_REQUEST_CREATE_FAILED",
          400
        );
      }
      requestId = String(createdReq.id);
    }

    // 5. Insert booking with WAITING_TECH, +15 min expires_at, and masked/full address
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + BOOKING_EXPIRY_MINUTES * 60 * 1000
    ).toISOString();

    const rawFullAddress =
      typeof body.full_address === "string" && body.full_address.trim()
        ? body.full_address.trim()
        : typeof body.address === "string" && body.address.trim()
          ? body.address.trim()
          : null;
    const maskedArea = deriveMaskedArea(
      rawFullAddress,
      typeof body.masked_area === "string" ? body.masked_area : null
    );

    const baseBookingInsert = {
      request_id: requestId,
      technician_id: technicianId,
      slot_id: slotId,
      status: "WAITING_TECH",
      idempotency_key: idempotencyKey,
      expires_at: expiresAt,
      updated_at: now.toISOString(),
    };

    let { data: createdBooking, error: insertErr } = await admin
      .from("bookings")
      .insert({
        ...baseBookingInsert,
        masked_area: maskedArea,
        full_address: rawFullAddress,
        ...(appliedConsultCredit === ONLINE_CONSULT_FEE_IDR
          ? { consult_credit_idr: ONLINE_CONSULT_FEE_IDR }
          : {}),
      })
      .select("*")
      .single();

    // Pre-migration v7/v3 fallback if optional columns are not yet present in DB
    if (
      insertErr &&
      (insertErr.code === "PGRST204" || insertErr.code === "42703")
    ) {
      const retry = await admin
        .from("bookings")
        .insert({
          ...baseBookingInsert,
          masked_area: maskedArea,
          full_address: rawFullAddress,
        })
        .select("*")
        .single();
      createdBooking = retry.data;
      insertErr = retry.error;
    }

    if (
      insertErr &&
      (insertErr.code === "PGRST204" || insertErr.code === "42703")
    ) {
      const retry = await admin
        .from("bookings")
        .insert(baseBookingInsert)
        .select("*")
        .single();
      createdBooking = retry.data;
      insertErr = retry.error;
    }

    if (insertErr) {
      if (isPgUniqueViolation(insertErr)) {
        const { data: racedIdempotent } = await admin
          .from("bookings")
          .select("*")
          .eq("idempotency_key", idempotencyKey)
          .maybeSingle();

        if (racedIdempotent) {
          return apiOk(
            { ...(racedIdempotent as Booking), idempotent: true },
            200
          );
        }

        return apiError(
          "This slot was already booked by another active order.",
          "SLOT_ALREADY_BOOKED",
          409
        );
      }

      return apiError(
        insertErr.message || "Failed to create booking.",
        "BOOKING_CREATE_FAILED",
        400
      );
    }

    return apiOk(createdBooking as Booking, 201);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create booking.";
    return apiError(message, "BOOKING_CREATE_FAILED", 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    if (!isValidUuid(body.booking_id)) {
      return apiError(
        "booking_id must be a valid UUID.",
        "INVALID_BOOKING_ID",
        400
      );
    }
    const bookingId = body.booking_id.trim();

    const action = typeof body.action === "string" ? body.action.trim() : "";
    if (!(VALID_PATCH_ACTIONS as readonly string[]).includes(action)) {
      return apiError(
        "Invalid action. Expected one of: accept, decline, expire, rebook, mark_complete, cancel_unpaid.",
        "INVALID_ACTION",
        400
      );
    }
    const typedAction = action as BookingPatchAction;

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    const { data: bookingRow, error: fetchErr } = await admin
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .maybeSingle();

    if (fetchErr) {
      return apiError("Failed to fetch booking.", "DB_QUERY_FAILED", 500);
    }
    if (!bookingRow) {
      return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
    }

    const booking = bookingRow as Booking;
    if (authUser) {
      const requiredRole =
        typedAction === "rebook" || typedAction === "cancel_unpaid"
          ? "homeowner"
          : typedAction === "expire"
            ? "participant"
            : "technician";
      const forbidden = await assertBookingParticipant(
        admin,
        booking,
        authUser.id,
        requiredRole
      );
      if (forbidden) return forbidden;
    } else {
      const anonBlocked = await assertAnonymousBookingPilotScope(
        admin,
        booking
      );
      if (anonBlocked) return anonBlocked;
    }
    const now = new Date();
    const nowIso = now.toISOString();
    const realMode = isRealAuthenticatedUser(authUser);

    if (typedAction === "cancel_unpaid") {
      const { data: stage1Rows, error: stage1Err } = await admin
        .from("escrow_transactions")
        .select("*")
        .eq("booking_id", booking.id)
        .eq("stage", "INSPECTION_FEE");

      if (stage1Err) {
        return apiError(
          "Failed to verify inspection payment status.",
          "DB_QUERY_FAILED",
          500
        );
      }

      const stage1Txs = (stage1Rows ?? []) as EscrowTransaction[];
      const alreadyPaid = stage1Txs.some(
        (tx) => tx.status === "HELD_IN_ESCROW" || tx.status === "PAID_OUT"
      );
      if (alreadyPaid) {
        return apiError(
          "Your inspection fee has already been paid, so this booking cannot be cancelled without a refund.",
          "ALREADY_PAID",
          409
        );
      }

      if (booking.status !== "WAITING_TECH") {
        return apiError(
          "This booking can no longer be cancelled.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      const { data: cancelledBooking, error: cancelErr } = await admin
        .from("bookings")
        .update({
          status: "CANCELLED",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "WAITING_TECH")
        .select("*")
        .single();

      if (cancelErr || !cancelledBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      for (const tx of stage1Txs) {
        if (tx.status === "PENDING") {
          await admin
            .from("escrow_transactions")
            .update({
              status: "EXPIRED",
              updated_at: nowIso,
            })
            .eq("id", tx.id)
            .eq("status", "PENDING");
        }
      }

      await admin
        .from("availability_slots")
        .update({ is_locked: false })
        .eq("id", booking.slot_id);

      await releaseConsultCreditReservation(
        admin,
        booking.request_id,
        booking.id
      );

      return apiOk(
        {
          booking: cancelledBooking as Booking,
          unlocked_slot_id: booking.slot_id,
        },
        200
      );
    }

    if (typedAction === "accept") {
      if (authUser) {
        const { data: techVerifyRow } = await admin
          .from("technicians")
          .select("id, is_verified")
          .eq("id", booking.technician_id)
          .maybeSingle();
        if (techVerifyRow && techVerifyRow.is_verified === false) {
          return apiError(
            "Your technician account is still under verification review and cannot accept orders yet.",
            "TECHNICIAN_NOT_VERIFIED",
            403
          );
        }
      }

      if (booking.status !== "WAITING_TECH") {
        return apiError(
          `Cannot accept booking from status '${booking.status}'. Expected 'WAITING_TECH'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      if (
        booking.expires_at &&
        now.getTime() > new Date(booking.expires_at).getTime()
      ) {
        return apiError(
          "The 15-minute technician acceptance window has expired.",
          "BOOKING_EXPIRED",
          409
        );
      }

      // Require Stage 1 INSPECTION_FEE to be HELD_IN_ESCROW or PAID_OUT before accepting
      const { data: stage1AcceptRows, error: stage1AcceptErr } = await admin
        .from("escrow_transactions")
        .select("id, status")
        .eq("booking_id", booking.id)
        .eq("stage", "INSPECTION_FEE");

      if (stage1AcceptErr) {
        return apiError(
          "Failed to verify inspection payment status.",
          "DB_QUERY_FAILED",
          500
        );
      }

      const stage1Paid = (stage1AcceptRows ?? []).some(
        (tx) => tx.status === "HELD_IN_ESCROW" || tx.status === "PAID_OUT"
      );
      if (!stage1Paid) {
        return apiError(
          "The homeowner must pay the inspection fee before you can accept this order.",
          "INSPECTION_UNPAID",
          409
        );
      }

      // Enforce 30-minute travel buffer against technician's other accepted/active jobs
      const [{ data: techSlots }, { data: otherAccepted }] = await Promise.all([
        admin
          .from("availability_slots")
          .select(
            "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
          )
          .eq("technician_id", booking.technician_id),
        admin
          .from("bookings")
          .select("id, slot_id, status")
          .eq("technician_id", booking.technician_id)
          .neq("id", booking.id)
          .in("status", [
            "ACCEPTED",
            "QUOTE_SENT",
            "IN_PROGRESS",
            "PENDING_CONFIRMATION",
          ]),
      ]);

      const slots = (techSlots ?? []) as AvailabilitySlot[];
      const currentSlot = slots.find((s) => s.id === booking.slot_id);
      if (!currentSlot) {
        return apiError(
          "Associated availability slot was not found.",
          "SLOT_NOT_FOUND",
          404
        );
      }

      const bufferMinutes = Number(
        currentSlot.travel_buffer_minutes ?? TRAVEL_BUFFER_MINUTES
      );
      const otherAcceptedSlotIds = new Set(
        (otherAccepted ?? []).map((b) => String(b.slot_id))
      );

      for (const s of slots) {
        if (
          otherAcceptedSlotIds.has(s.id) &&
          isIntervalOverlapWithBuffer(
            currentSlot.slot_start,
            currentSlot.slot_end,
            s.slot_start,
            s.slot_end,
            bufferMinutes
          )
        ) {
          return apiError(
            `Accepting this booking violates the ${bufferMinutes}-minute travel buffer with another active job.`,
            "TRAVEL_BUFFER_CONFLICT",
            409
          );
        }
      }

      const { data: updatedBooking, error: updateErr } = await admin
        .from("bookings")
        .update({
          status: "ACCEPTED",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "WAITING_TECH")
        .select("*")
        .single();

      if (updateErr || !updatedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      // Lock the accepted slot and any adjacent unbooked slots within the 30-min buffer
      const bufferLockedSlotIds: string[] = [];
      for (const s of slots) {
        if (
          s.id !== currentSlot.id &&
          !s.is_locked &&
          isIntervalOverlapWithBuffer(
            currentSlot.slot_start,
            currentSlot.slot_end,
            s.slot_start,
            s.slot_end,
            bufferMinutes
          )
        ) {
          bufferLockedSlotIds.push(s.id);
        }
      }

      const slotsToLock = [currentSlot.id, ...bufferLockedSlotIds];
      await admin
        .from("availability_slots")
        .update({ is_locked: true, travel_buffer_minutes: bufferMinutes })
        .in("id", slotsToLock);

      return apiOk(
        {
          booking: updatedBooking as Booking,
          locked_slot_id: currentSlot.id,
          travel_buffer_minutes: bufferMinutes,
          buffer_locked_slot_ids: bufferLockedSlotIds,
        },
        200
      );
    }

    if (typedAction === "decline" || typedAction === "expire") {
      if (booking.status !== "WAITING_TECH") {
        return apiError(
          `Cannot ${typedAction} booking from status '${booking.status}'. Expected 'WAITING_TECH'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      if (
        typedAction === "expire" &&
        realMode &&
        booking.expires_at &&
        now.getTime() < new Date(booking.expires_at).getTime()
      ) {
        return apiError(
          "The 15-minute technician acceptance window has not expired yet.",
          "BOOKING_NOT_EXPIRED",
          409
        );
      }

      const { data: stage1CheckRows, error: stage1CheckErr } = await admin
        .from("escrow_transactions")
        .select("id, status")
        .eq("booking_id", booking.id)
        .eq("stage", "INSPECTION_FEE");

      if (stage1CheckErr) {
        return apiError(
          "Failed to verify inspection payment status.",
          "DB_QUERY_FAILED",
          500
        );
      }

      const stage1Paid = (stage1CheckRows ?? []).some(
        (tx) => tx.status === "HELD_IN_ESCROW" || tx.status === "PAID_OUT"
      );
      if (!stage1Paid) {
        return apiError(
          "Inspection payment must be confirmed before declining or rebooking this order.",
          "INSPECTION_UNPAID",
          409
        );
      }

      const { data: updatedBooking, error: updateErr } = await admin
        .from("bookings")
        .update({
          status: "REBOOK_REQUIRED",
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "WAITING_TECH")
        .select("*")
        .single();

      if (updateErr || !updatedBooking) {
        return apiError(
          "Booking status changed concurrently; please refresh.",
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      await admin
        .from("availability_slots")
        .update({ is_locked: false })
        .eq("id", booking.slot_id);

      return apiOk(
        {
          booking: updatedBooking as Booking,
          unlocked_slot_id: booking.slot_id,
          escrow_preserved: true,
        },
        200
      );
    }

    if (typedAction === "rebook") {
      if (booking.status !== "REBOOK_REQUIRED") {
        return apiError(
          `Cannot rebook from status '${booking.status}'. Expected 'REBOOK_REQUIRED'.`,
          "INVALID_STATE_TRANSITION",
          409
        );
      }

      if (!isValidUuid(body.new_technician_id) || !isValidUuid(body.new_slot_id)) {
        return apiError(
          "Both new_technician_id and new_slot_id must be valid UUIDs.",
          "INVALID_REBOOK_TARGET",
          400
        );
      }

      const newTechnicianId = body.new_technician_id.trim();
      const newSlotId = body.new_slot_id.trim();

      if (!authUser) {
        const targetBlocked = assertAnonymousPilotScope({
          technicianId: newTechnicianId,
        });
        if (targetBlocked) return targetBlocked;
      }

      const { data: newSlotRow, error: slotErr } = await admin
        .from("availability_slots")
        .select("id, technician_id, slot_start, is_locked")
        .eq("id", newSlotId)
        .maybeSingle();

      if (slotErr) {
        return apiError(
          "Failed to verify replacement slot.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!newSlotRow) {
        return apiError(
          "Replacement availability slot not found.",
          "SLOT_NOT_FOUND",
          404
        );
      }
      if (newSlotRow.technician_id !== newTechnicianId) {
        return apiError(
          "Replacement slot does not belong to the replacement technician.",
          "SLOT_TECHNICIAN_MISMATCH",
          400
        );
      }
      if (newSlotRow.is_locked) {
        return apiError(
          "Replacement slot is currently locked.",
          "SLOT_LOCKED",
          409
        );
      }
      if (
        realMode &&
        newSlotRow.slot_start &&
        isSlotPassedWib(String(newSlotRow.slot_start), now, 30)
      ) {
        return apiError(
          "This time slot has already passed. Please choose an upcoming time.",
          "SLOT_PASSED",
          409
        );
      }

      const { data: targetConflicts } = await admin
        .from("bookings")
        .select("id")
        .eq("technician_id", newTechnicianId)
        .eq("slot_id", newSlotId)
        .neq("id", booking.id)
        .in("status", ALL_ACTIVE_STATUSES);

      if (targetConflicts && targetConflicts.length > 0) {
        return apiError(
          "Replacement slot already has an active booking.",
          "SLOT_ALREADY_BOOKED",
          409
        );
      }

      const nextExpiresAt = new Date(
        now.getTime() + BOOKING_EXPIRY_MINUTES * 60 * 1000
      ).toISOString();

      const { data: updatedBooking, error: updateErr } = await admin
        .from("bookings")
        .update({
          technician_id: newTechnicianId,
          slot_id: newSlotId,
          status: "WAITING_TECH",
          expires_at: nextExpiresAt,
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .eq("status", "REBOOK_REQUIRED")
        .select("*")
        .single();

      if (updateErr) {
        if (isPgUniqueViolation(updateErr)) {
          return apiError(
            "Replacement slot was just booked by another order.",
            "SLOT_ALREADY_BOOKED",
            409
          );
        }
        return apiError(
          updateErr.message || "Failed to rebook order.",
          "REBOOK_FAILED",
          409
        );
      }

      if (booking.slot_id !== newSlotId) {
        await admin
          .from("availability_slots")
          .update({ is_locked: false })
          .eq("id", booking.slot_id);
      }

      return apiOk(
        {
          booking: updatedBooking as Booking,
          inspection_fee_carried_over: true,
        },
        200
      );
    }

    // action === "mark_complete"
    if (booking.status !== "IN_PROGRESS") {
      return apiError(
        `Cannot mark booking complete from status '${booking.status}'. Expected 'IN_PROGRESS'.`,
        "INVALID_STATE_TRANSITION",
        409
      );
    }

    const completionPhotoUrl =
      typeof body.completion_photo_url === "string"
        ? body.completion_photo_url.trim()
        : "";
    if (!completionPhotoUrl) {
      return apiError(
        "completion_photo_url is required to mark a repair as complete.",
        "MISSING_COMPLETION_PHOTO",
        400
      );
    }

    const autoReleaseAt = new Date(
      now.getTime() + AUTO_RELEASE_HOURS * 60 * 60 * 1000
    ).toISOString();

    const { data: completedRow, error: completeErr } = await admin
      .from("bookings")
      .update({
        status: "PENDING_CONFIRMATION",
        completion_photo_url: completionPhotoUrl,
        auto_release_at: autoReleaseAt,
        updated_at: nowIso,
      })
      .eq("id", booking.id)
      .eq("status", "IN_PROGRESS")
      .select("*")
      .single();

    if (completeErr || !completedRow) {
      return apiError(
        "Booking status changed concurrently; please refresh.",
        "INVALID_STATE_TRANSITION",
        409
      );
    }

    return apiOk(completedRow as Booking, 200);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update booking.";
    return apiError(message, "BOOKING_UPDATE_FAILED", 500);
  }
}
