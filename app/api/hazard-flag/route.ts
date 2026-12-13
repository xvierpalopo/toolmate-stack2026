import { randomUUID } from "node:crypto";
import {
  apiError,
  apiOk,
  createSupabaseAdmin,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  assertAnonymousBookingPilotScope,
  assertAnonymousPilotScope,
  assertAnonymousRequestPilotScope,
  assertAnonymousTechnicianPilotScope,
  assertBookingParticipant,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import { DEMO_USERS } from "@/lib/demoFallback";
import {
  extractOnlineConsult,
  getHazardCategoryLabel,
  isValidHazardFlagCategory,
  mergeOnlineConsultIntoTriage,
  mergeTriageJson,
  type BookingHazardFlag,
  type ConsultHazardFlag,
  type OnlineConsultMessage,
  type UserHazardFlag,
} from "@/lib/consultDefaults";
import type { Booking, ServiceRequest } from "@/types/database";

const DEFAULT_HOMEOWNER_OVERRIDE_ALERT =
  "Safety hazard flagged by homeowner. Stop any hands-on check, switch off the nearby breaker or main water valve only if safe and dry, and book an On-Site Verified Pro.";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const source = typeof body.source === "string" ? body.source.trim() : "";
    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;
    const nowIso = new Date().toISOString();

    if (source === "homeowner_override") {
      const requestIdRaw =
        typeof body.request_id === "string" && isValidUuid(body.request_id)
          ? body.request_id.trim()
          : null;
      const reason =
        typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
      const flaggedByName =
        typeof body.flagged_by_name === "string" && body.flagged_by_name.trim()
          ? body.flagged_by_name.trim().slice(0, 60)
          : (typeof authUser?.user_metadata?.full_name === "string" &&
              authUser.user_metadata.full_name.trim()) ||
            "Homeowner";

      let reqRow: ServiceRequest | null = null;
      if (requestIdRaw) {
        const { data } = await admin
          .from("service_requests")
          .select("*")
          .eq("id", requestIdRaw)
          .maybeSingle();
        if (data) {
          reqRow = data as ServiceRequest;
        }
      }

      if (reqRow) {
        if (authUser) {
          if (reqRow.homeowner_id !== authUser.id) {
            return apiError(
              "You do not have permission to update this service request.",
              "FORBIDDEN",
              403
            );
          }
        } else {
          const anonBlocked = assertAnonymousRequestPilotScope(reqRow);
          if (anonBlocked) return anonBlocked;
        }
      }

      const userHazardFlag: UserHazardFlag = {
        flagged: true,
        source: "homeowner_override",
        ...(reason ? { reason } : {}),
        flagged_at: nowIso,
        flagged_by_id: authUser?.id || reqRow?.homeowner_id || DEMO_USERS.homeowner.id,
        flagged_by_name: flaggedByName,
      };

      const baseTriage = reqRow?.ai_triage_json ?? body.triage_snapshot ?? {};
      const existingScore = Number(
        (baseTriage as Record<string, unknown> | null)?.hazard_score ?? 0
      );
      const existingAlert =
        typeof (baseTriage as Record<string, unknown> | null)?.safety_alert ===
        "string"
          ? String((baseTriage as Record<string, unknown>).safety_alert).trim()
          : "";

      const mergedTriage = mergeTriageJson(baseTriage, {
        is_hazard: true,
        hazard_score: Math.max(Number.isFinite(existingScore) ? existingScore : 0, 85),
        safety_alert:
          existingAlert ||
          (reason
            ? `Safety hazard reported: ${reason}. ${DEFAULT_HOMEOWNER_OVERRIDE_ALERT}`
            : DEFAULT_HOMEOWNER_OVERRIDE_ALERT),
        user_hazard_flag: userHazardFlag,
      });

      if (reqRow) {
        const { error: updErr } = await admin
          .from("service_requests")
          .update({ ai_triage_json: mergedTriage })
          .eq("id", reqRow.id);
        if (updErr) {
          return apiError("Failed to save safety hazard flag.", "DB_UPDATE_FAILED", 500);
        }
        return apiOk(
          {
            request_id: reqRow.id,
            ai_triage_json: mergedTriage,
            user_hazard_flag: userHazardFlag,
          },
          200
        );
      }

      const homeownerId = authUser?.id || DEMO_USERS.homeowner.id;
      const description =
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim()
          : reason || "Homeowner flagged safety hazard";
      const photoUrl =
        typeof body.photo_url === "string" && body.photo_url.trim()
          ? body.photo_url.trim()
          : "/demo/ac-leaking.jpg";

      const { data: created, error: createErr } = await admin
        .from("service_requests")
        .insert({
          homeowner_id: homeownerId,
          photo_url: photoUrl,
          description,
          ai_triage_json: mergedTriage,
        })
        .select("*")
        .single();

      if (createErr || !created) {
        return apiError(
          createErr?.message || "Failed to save safety hazard flag.",
          "DB_INSERT_FAILED",
          500
        );
      }

      return apiOk(
        {
          request_id: String((created as ServiceRequest).id),
          ai_triage_json: mergedTriage,
          user_hazard_flag: userHazardFlag,
        },
        200
      );
    }

    if (source === "technician_consult") {
      if (!isValidUuid(body.request_id)) {
        return apiError("request_id must be a valid UUID.", "INVALID_REQUEST_ID", 400);
      }
      if (!isValidHazardFlagCategory(body.category)) {
        return apiError("Please choose a valid safety hazard category.", "INVALID_CATEGORY", 400);
      }
      const stabilizationNote =
        typeof body.stabilization_note === "string"
          ? body.stabilization_note.trim().slice(0, 400)
          : "";
      if (stabilizationNote.length < 5) {
        return apiError(
          "Please provide short stabilization instructions for the homeowner.",
          "INVALID_STABILIZATION_NOTE",
          400
        );
      }

      const requestId = body.request_id.trim();
      const { data: reqRow } = await admin
        .from("service_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!reqRow) {
        return apiError("Consultation request not found.", "REQUEST_NOT_FOUND", 404);
      }
      const req = reqRow as ServiceRequest;
      const consult = extractOnlineConsult(req.ai_triage_json);
      if (!consult) {
        return apiError("Online consultation not found.", "CONSULT_NOT_FOUND", 404);
      }

      const requestedTechId =
        typeof body.technician_id === "string" && isValidUuid(body.technician_id)
          ? body.technician_id.trim()
          : consult.technician_id ?? null;

      type TechCheckRow = { id: string; user_id: string; is_verified: boolean };
      let techRow: TechCheckRow | null = null;
      if (authUser) {
        const query = requestedTechId
          ? admin
              .from("technicians")
              .select("id, user_id, is_verified")
              .eq("id", requestedTechId)
              .maybeSingle()
          : admin
              .from("technicians")
              .select("id, user_id, is_verified")
              .eq("user_id", authUser.id)
              .maybeSingle();
        const { data } = await query;
        if (!data || String(data.user_id) !== authUser.id) {
          return apiError("Forbidden.", "FORBIDDEN", 403);
        }
        techRow = data as TechCheckRow;
      } else {
        const anonReqBlocked = assertAnonymousRequestPilotScope(req);
        if (anonReqBlocked) return anonReqBlocked;
        if (requestedTechId) {
          const { data } = await admin
            .from("technicians")
            .select("id, user_id, is_verified")
            .eq("id", requestedTechId)
            .maybeSingle();
          techRow = (data as TechCheckRow | null) ?? null;
          if (techRow) {
            const anonTechBlocked = assertAnonymousTechnicianPilotScope(techRow);
            if (anonTechBlocked) return anonTechBlocked;
          } else {
            const anonTechBlocked = assertAnonymousPilotScope({
              technicianId: requestedTechId,
            });
            if (anonTechBlocked) return anonTechBlocked;
          }
        }
      }

      if (techRow && !techRow.is_verified) {
        return apiError(
          "Only verified technicians can flag a safety hazard.",
          "TECHNICIAN_NOT_VERIFIED",
          403
        );
      }

      const flaggedById = techRow?.id || requestedTechId || "technician";
      const flaggedByName =
        typeof body.technician_name === "string" && body.technician_name.trim()
          ? body.technician_name.trim().slice(0, 60)
          : consult.technician_name || "Verified Specialist";

      const hazardFlag: ConsultHazardFlag = {
        flagged: true,
        source: "technician_consult",
        category: body.category,
        stabilization_note: stabilizationNote,
        flagged_by_id: flaggedById,
        flagged_by_name: flaggedByName,
        flagged_at: nowIso,
      };

      const categoryLabel = getHazardCategoryLabel(body.category);
      const alertMsg: OnlineConsultMessage = {
        id: `sys-${randomUUID().slice(0, 8)}`,
        sender_role: "system",
        sender_name: "ToolMate Safety",
        content: `Safety hazard flagged by ${flaggedByName} (${categoryLabel}): ${stabilizationNote}. Online consultation is now locked for your safety. Your Rp 15,000 credit stays active for an On-Site Verified Pro.`,
        created_at: nowIso,
      };

      const mergedWithConsult = mergeOnlineConsultIntoTriage(req.ai_triage_json, {
        status: "HAZARD_FLAGGED",
        hazard_flag: hazardFlag,
        messages: [...consult.messages, alertMsg],
        updated_at: nowIso,
      });

      const existingScore = Number(
        (req.ai_triage_json as Record<string, unknown> | null)?.hazard_score ?? 0
      );
      const finalTriage = mergeTriageJson(mergedWithConsult, {
        is_hazard: true,
        hazard_score: Math.max(Number.isFinite(existingScore) ? existingScore : 0, 90),
        safety_alert: stabilizationNote,
      });

      const { error: updErr } = await admin
        .from("service_requests")
        .update({ ai_triage_json: finalTriage })
        .eq("id", req.id);

      if (updErr) {
        return apiError("Failed to save safety hazard flag.", "DB_UPDATE_FAILED", 500);
      }

      return apiOk(
        {
          request_id: req.id,
          online_consult: extractOnlineConsult(finalTriage),
          hazard_flag: hazardFlag,
        },
        200
      );
    }

    if (source === "technician_booking") {
      if (!isValidUuid(body.booking_id)) {
        return apiError("booking_id must be a valid UUID.", "INVALID_BOOKING_ID", 400);
      }
      if (!isValidHazardFlagCategory(body.category)) {
        return apiError("Please choose a valid safety hazard category.", "INVALID_CATEGORY", 400);
      }
      const stabilizationNote =
        typeof body.stabilization_note === "string"
          ? body.stabilization_note.trim().slice(0, 400)
          : "";
      if (stabilizationNote.length < 5) {
        return apiError(
          "Please provide short stabilization instructions for the homeowner.",
          "INVALID_STABILIZATION_NOTE",
          400
        );
      }

      const bookingId = body.booking_id.trim();
      const { data: bookingRow } = await admin
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle();
      if (!bookingRow) {
        return apiError("Booking not found.", "BOOKING_NOT_FOUND", 404);
      }
      const booking = bookingRow as Booking;

      if (authUser) {
        const forbidden = await assertBookingParticipant(
          admin,
          booking,
          authUser.id,
          "technician"
        );
        if (forbidden) return forbidden;
      } else {
        const anonBlocked = await assertAnonymousBookingPilotScope(
          admin,
          booking
        );
        if (anonBlocked) return anonBlocked;
      }

      const { data: techRow } = await admin
        .from("technicians")
        .select("id, user_id, is_verified")
        .eq("id", booking.technician_id)
        .maybeSingle();

      if (techRow && !techRow.is_verified) {
        return apiError(
          "Only verified technicians can flag a safety hazard.",
          "TECHNICIAN_NOT_VERIFIED",
          403
        );
      }

      let flaggedByName =
        typeof body.technician_name === "string" && body.technician_name.trim()
          ? body.technician_name.trim().slice(0, 60)
          : "";
      if (!flaggedByName && techRow?.user_id) {
        const { data: prof } = await admin
          .from("profiles")
          .select("full_name")
          .eq("id", techRow.user_id)
          .maybeSingle();
        flaggedByName =
          typeof prof?.full_name === "string" && prof.full_name.trim()
            ? prof.full_name.trim()
            : "Verified Technician";
      }
      if (!flaggedByName) {
        flaggedByName = "Verified Technician";
      }

      const hazardFlag: BookingHazardFlag = {
        flagged: true,
        source: "technician_booking",
        category: body.category,
        stabilization_note: stabilizationNote,
        flagged_by_id: booking.technician_id,
        flagged_by_name: flaggedByName,
        flagged_at: nowIso,
      };

      const categoryLabel = getHazardCategoryLabel(body.category);
      const alertText = `Safety Alert (${categoryLabel}): ${stabilizationNote}`;

      const existingIssueReport =
        booking.issue_report &&
        typeof booking.issue_report === "object" &&
        !Array.isArray(booking.issue_report)
          ? (booking.issue_report as unknown as Record<string, unknown>)
          : {};
      const existingOrderChat = Array.isArray(existingIssueReport.order_chat)
        ? existingIssueReport.order_chat
        : [];

      // Contract #5 + compatible with Order Chat (app/api/bookings/chat/route.ts)
      const orderChatEntry = {
        id: `hz-${randomUUID().slice(0, 8)}`,
        booking_id: booking.id,
        channel: "order",
        sender_role: "technician",
        sender_name: flaggedByName,
        content: alertText,
        message: alertText,
        created_at: nowIso,
      };

      const mergedIssueReport = {
        ...existingIssueReport,
        hazard_flag: hazardFlag,
        order_chat: [...existingOrderChat, orderChatEntry],
      };

      // CRITICAL: On-site order stays active (never cancel or mutate booking.status)
      const { data: updatedBooking, error: updErr } = await admin
        .from("bookings")
        .update({
          issue_report: mergedIssueReport,
          updated_at: nowIso,
        })
        .eq("id", booking.id)
        .select("*")
        .single();

      if (updErr) {
        return apiError(
          updErr.message || "Failed to save booking safety hazard flag.",
          "DB_UPDATE_FAILED",
          500
        );
      }

      // Non-destructively sync is_hazard & safety_alert onto linked service_request
      if (booking.request_id && isValidUuid(booking.request_id)) {
        const { data: reqRow } = await admin
          .from("service_requests")
          .select("id, ai_triage_json")
          .eq("id", booking.request_id)
          .maybeSingle();
        if (reqRow) {
          const mergedReqTriage = mergeTriageJson(
            (reqRow as ServiceRequest).ai_triage_json,
            {
              is_hazard: true,
              safety_alert: stabilizationNote,
            }
          );
          await admin
            .from("service_requests")
            .update({ ai_triage_json: mergedReqTriage })
            .eq("id", booking.request_id);
        }
      }

      return apiOk(
        {
          booking: updatedBooking ?? { ...booking, issue_report: mergedIssueReport },
          hazard_flag: hazardFlag,
        },
        200
      );
    }

    return apiError(
      "Invalid source. Expected homeowner_override, technician_consult, or technician_booking.",
      "INVALID_SOURCE",
      400
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to flag safety hazard.";
    return apiError(message, "HAZARD_FLAG_FAILED", 500);
  }
}
