import {
  ACTIVE_BOOKING_STATUSES,
  LEGACY_ACTIVE_BOOKING_STATUSES,
  apiError,
  apiOk,
  createSupabaseAdmin,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  assertTechnicianOwner,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import type { AvailabilitySlot, Technician } from "@/types/database";

const ALL_ACTIVE_STATUSES = [
  ...ACTIVE_BOOKING_STATUSES,
  ...LEGACY_ACTIVE_BOOKING_STATUSES,
];

export async function PATCH(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const hasSlotUpdate = body.slot_id !== undefined || body.is_locked !== undefined;
    const hasWeeklyHoursUpdate = body.weekly_hours !== undefined;

    if (!hasSlotUpdate && !hasWeeklyHoursUpdate) {
      return apiError(
        "Provide slot_id with boolean is_locked, and/or technician_id with weekly_hours.",
        "INVALID_SCHEDULE_PAYLOAD",
        400
      );
    }

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    let updatedSlot: AvailabilitySlot | null = null;
    let updatedTechnician: Technician | null = null;

    if (hasSlotUpdate) {
      if (!isValidUuid(body.slot_id)) {
        return apiError(
          "slot_id must be a valid UUID.",
          "INVALID_SLOT_ID",
          400
        );
      }
      if (typeof body.is_locked !== "boolean") {
        return apiError(
          "is_locked must be a boolean.",
          "INVALID_IS_LOCKED",
          400
        );
      }

      const slotId = body.slot_id.trim();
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
      if (authUser) {
        const forbidden = await assertTechnicianOwner(
          admin,
          slot.technician_id,
          authUser.id
        );
        if (forbidden) return forbidden;
      }

      if (body.technician_id !== undefined) {
        if (!isValidUuid(body.technician_id)) {
          return apiError(
            "technician_id must be a valid UUID.",
            "INVALID_TECHNICIAN_ID",
            400
          );
        }
        if (slot.technician_id !== body.technician_id.trim()) {
          return apiError(
            "Slot does not belong to the specified technician.",
            "SLOT_TECHNICIAN_MISMATCH",
            400
          );
        }
      }

      const { data: activeBookings, error: activeErr } = await admin
        .from("bookings")
        .select("id, status")
        .eq("slot_id", slotId)
        .in("status", ALL_ACTIVE_STATUSES);

      if (activeErr) {
        return apiError(
          "Failed to check active bookings on this slot.",
          "DB_QUERY_FAILED",
          500
        );
      }

      if (activeBookings && activeBookings.length > 0) {
        return apiError(
          "Cannot block or modify a slot that currently has an active booking.",
          "SLOT_HAS_ACTIVE_BOOKING",
          409
        );
      }

      const { data: savedSlot, error: updateSlotErr } = await admin
        .from("availability_slots")
        .update({ is_locked: body.is_locked })
        .eq("id", slotId)
        .select(
          "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
        )
        .single();

      if (updateSlotErr || !savedSlot) {
        return apiError(
          updateSlotErr?.message || "Failed to update slot lock state.",
          "SLOT_UPDATE_FAILED",
          500
        );
      }

      updatedSlot = savedSlot as AvailabilitySlot;
    }

    if (hasWeeklyHoursUpdate) {
      if (!isValidUuid(body.technician_id)) {
        return apiError(
          "technician_id (UUID) is required when updating weekly_hours.",
          "INVALID_TECHNICIAN_ID",
          400
        );
      }

      const weeklyHours =
        typeof body.weekly_hours === "string" ? body.weekly_hours.trim() : "";
      if (!weeklyHours) {
        return apiError(
          "weekly_hours must be a non-empty string.",
          "INVALID_WEEKLY_HOURS",
          400
        );
      }

      const techOrUserId = body.technician_id.trim();
      const { data: techMatch, error: findTechErr } = await admin
        .from("technicians")
        .select("id, user_id")
        .or(`id.eq.${techOrUserId},user_id.eq.${techOrUserId}`)
        .maybeSingle();

      if (findTechErr) {
        return apiError(
          "Failed to look up technician.",
          "DB_QUERY_FAILED",
          500
        );
      }
      if (!techMatch) {
        return apiError("Technician not found.", "TECHNICIAN_NOT_FOUND", 404);
      }
      if (authUser && String(techMatch.user_id) !== authUser.id) {
        return apiError(
          "You do not have permission to update another technician's weekly hours.",
          "FORBIDDEN",
          403
        );
      }

      const { data: savedTech, error: updateTechErr } = await admin
        .from("technicians")
        .update({ weekly_hours: weeklyHours })
        .eq("id", techMatch.id)
        .select("*")
        .single();

      if (updateTechErr || !savedTech) {
        return apiError(
          updateTechErr?.message || "Failed to update technician weekly hours.",
          "TECHNICIAN_UPDATE_FAILED",
          500
        );
      }

      updatedTechnician = savedTech as Technician;
    }

    return apiOk(
      {
        slot: updatedSlot,
        technician: updatedTechnician,
      },
      200
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update schedule.";
    return apiError(message, "SCHEDULE_UPDATE_FAILED", 500);
  }
}
