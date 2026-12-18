import {
  ACTIVE_BOOKING_STATUSES,
  LEGACY_ACTIVE_BOOKING_STATUSES,
  TRAVEL_BUFFER_MINUTES,
  apiError,
  apiOk,
  createSupabaseAdmin,
  formatSlotRangeWib,
  isIntervalOverlapWithBuffer,
  isValidUuid,
  parseJsonBody,
} from "@/lib/supabase";
import {
  assertAnonymousPilotScope,
  assertAnonymousTechnicianPilotScope,
  assertTechnicianOwner,
  resolveOptionalAuth,
} from "@/lib/authGuard";
import {
  deduplicateAvailabilitySlots,
  ensureUpcomingSlotsForTechnician,
  extractDayOverrides,
  formatWorkingHoursSummary,
  getNextWibDates,
  getStartOfTodayWibIso,
  getWibBlockKeyFromIso,
  getWibDateKey,
  isRealAuthenticatedUser,
  isSlotPassedWib,
  parseBlockRange,
  resolveWorkingHoursConfig,
  sortBlocksChronologically,
  validateWorkingHoursPayload,
  wibBlockToIsoRange,
  type ScheduleDayOverride,
  type ScheduleSlotView,
  type WorkingHoursConfig,
} from "@/lib/scheduleConfig";
import type { AvailabilitySlot, Technician } from "@/types/database";

const ALL_ACTIVE_STATUSES = [
  ...ACTIVE_BOOKING_STATUSES,
  ...LEGACY_ACTIVE_BOOKING_STATUSES,
];

const TRAVEL_BUFFER_ACTIVE_STATUSES = new Set<string>([
  "ACCEPTED",
  "QUOTE_SENT",
  "IN_PROGRESS",
  "PENDING_CONFIRMATION",
  "DECLINED_PENDING_REPORT",
  "HANDOVER_REVIEW",
  "DISPUTED",
  "UNDER_CS_REVIEW",
]);

function computeBufferProtectedSlotInfo(
  allTechSlots: AvailabilitySlot[],
  bookingRefs: Array<{ slot_id?: unknown; status?: unknown }>
): {
  activeBookedSlots: AvailabilitySlot[];
  bufferProtectedSlotIds: Set<string>;
} {
  const bufferBookedSlotIds = new Set<string>();
  for (const row of bookingRefs) {
    if (
      typeof row.slot_id === "string" &&
      row.slot_id &&
      TRAVEL_BUFFER_ACTIVE_STATUSES.has(String(row.status ?? ""))
    ) {
      bufferBookedSlotIds.add(row.slot_id);
    }
  }

  const activeBookedSlots = allTechSlots.filter((s) =>
    bufferBookedSlotIds.has(s.id)
  );
  const bufferProtectedSlotIds = new Set<string>();

  if (activeBookedSlots.length > 0) {
    for (const candidate of allTechSlots) {
      if (bufferBookedSlotIds.has(candidate.id)) continue;
      for (const booked of activeBookedSlots) {
        const bufferMin = Number(
          booked.travel_buffer_minutes ?? TRAVEL_BUFFER_MINUTES
        );
        if (
          isIntervalOverlapWithBuffer(
            booked.slot_start,
            booked.slot_end,
            candidate.slot_start,
            candidate.slot_end,
            bufferMin
          )
        ) {
          bufferProtectedSlotIds.add(candidate.id);
          break;
        }
      }
    }
  }

  return { activeBookedSlots, bufferProtectedSlotIds };
}

function overlapsAnyBookedBuffer(
  slotStart: string,
  slotEnd: string,
  activeBookedSlots: AvailabilitySlot[]
): boolean {
  return activeBookedSlots.some((booked) =>
    isIntervalOverlapWithBuffer(
      booked.slot_start,
      booked.slot_end,
      slotStart,
      slotEnd,
      Number(booked.travel_buffer_minutes ?? TRAVEL_BUFFER_MINUTES)
    )
  );
}

interface TechScheduleRow {
  id: string;
  user_id: string;
  is_verified: boolean;
  weekly_hours?: string | null;
  verification_profile?: Record<string, unknown> | null;
}

async function resolveTargetTechnician(params: {
  admin: ReturnType<typeof createSupabaseAdmin>;
  authUser: { id: string; email?: string | null } | null;
  technicianIdParam: string | null;
}): Promise<{ tech: TechScheduleRow; errorResponse: null } | { tech: null; errorResponse: Response }> {
  const { admin, authUser, technicianIdParam } = params;

  if (technicianIdParam && !isValidUuid(technicianIdParam)) {
    return {
      tech: null,
      errorResponse: apiError(
        "technicianId must be a valid UUID.",
        "INVALID_TECHNICIAN_ID",
        400
      ),
    };
  }

  let techRow: TechScheduleRow | null = null;

  if (technicianIdParam) {
    const { data, error } = await admin
      .from("technicians")
      .select("id, user_id, is_verified, weekly_hours, verification_profile")
      .or(`id.eq.${technicianIdParam},user_id.eq.${technicianIdParam}`)
      .maybeSingle();

    if (error) {
      return {
        tech: null,
        errorResponse: apiError(
          "Failed to load technician profile.",
          "DB_QUERY_FAILED",
          500
        ),
      };
    }
    techRow = (data as TechScheduleRow | null) ?? null;
  } else if (authUser) {
    const { data, error } = await admin
      .from("technicians")
      .select("id, user_id, is_verified, weekly_hours, verification_profile")
      .eq("user_id", authUser.id)
      .maybeSingle();

    if (error) {
      return {
        tech: null,
        errorResponse: apiError(
          "Failed to load technician profile.",
          "DB_QUERY_FAILED",
          500
        ),
      };
    }
    techRow = (data as TechScheduleRow | null) ?? null;
  } else {
    return {
      tech: null,
      errorResponse: apiError(
        "technicianId is required.",
        "INVALID_TECHNICIAN_ID",
        400
      ),
    };
  }

  if (!techRow) {
    return {
      tech: null,
      errorResponse: apiError("Technician not found.", "TECHNICIAN_NOT_FOUND", 404),
    };
  }

  if (authUser) {
    if (String(techRow.user_id) !== authUser.id) {
      return {
        tech: null,
        errorResponse: apiError(
          "You do not have permission to access or modify this technician's schedule.",
          "FORBIDDEN",
          403
        ),
      };
    }
    if (!Boolean(techRow.is_verified)) {
      return {
        tech: null,
        errorResponse: apiError(
          "Your technician account must be verified before managing schedule settings.",
          "TECHNICIAN_NOT_VERIFIED",
          403
        ),
      };
    }
  } else {
    const anonBlocked = assertAnonymousTechnicianPilotScope(techRow);
    if (anonBlocked) {
      return { tech: null, errorResponse: anonBlocked };
    }
  }

  return { tech: techRow, errorResponse: null };
}

async function buildTechnicianSchedulePayload(params: {
  admin: ReturnType<typeof createSupabaseAdmin>;
  tech: TechScheduleRow;
  realMode: boolean;
  now?: Date;
}) {
  const { admin, tech, realMode, now = new Date() } = params;
  const workingHours = resolveWorkingHoursConfig(
    tech.id,
    tech.verification_profile
  );
  const dayOverrides = extractDayOverrides(tech.verification_profile);
  const dates = getNextWibDates(7, now);
  const windowDateSet = new Set(dates.map((d) => d.dateKey));
  const startOfTodayWib = getStartOfTodayWibIso(now);

  const { data: rawSlots, error: slotsErr } = await admin
    .from("availability_slots")
    .select(
      "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
    )
    .eq("technician_id", tech.id)
    .gte("slot_start", startOfTodayWib)
    .order("slot_start", { ascending: true });

  if (slotsErr) {
    throw new Error(slotsErr.message || "Failed to load availability slots.");
  }

  const typedRawSlots = (rawSlots ?? []) as AvailabilitySlot[];
  const activeSlotIds = new Set<string>();

  if (typedRawSlots.length > 0) {
    const rawSlotIdSet = new Set(typedRawSlots.map((s) => s.id));
    const { data: activeBookings } = await admin
      .from("bookings")
      .select("slot_id")
      .eq("technician_id", tech.id)
      .in("status", ALL_ACTIVE_STATUSES);

    for (const b of activeBookings ?? []) {
      if (b.slot_id && rawSlotIdSet.has(String(b.slot_id))) {
        activeSlotIds.add(String(b.slot_id));
      }
    }
  }

  const dedupedRawSlots = deduplicateAvailabilitySlots(typedRawSlots, {
    technicianIdFallback: tech.id,
    activeSlotIds,
  });

  const materializedSlots = await ensureUpcomingSlotsForTechnician({
    admin,
    technicianId: tech.id,
    workingHours,
    dayOverrides,
    existingSlots: dedupedRawSlots,
    activeSlotIds,
    days: 7,
    now,
  });

  const windowSlots = deduplicateAvailabilitySlots(
    materializedSlots.filter((s) => windowDateSet.has(getWibDateKey(s.slot_start))),
    { technicianIdFallback: tech.id, activeSlotIds }
  );

  const slotViews: ScheduleSlotView[] = deduplicateAvailabilitySlots(
    windowSlots.map((slot) => {
      const dateKey = getWibDateKey(slot.slot_start);
      const blockKey = getWibBlockKeyFromIso(slot.slot_start, slot.slot_end);
      const isLocked = Boolean(slot.is_locked);
      const hasActiveBooking = activeSlotIds.has(slot.id);
      const isPassed = isSlotPassedWib(slot.slot_start, now, 30);

      return {
        id: slot.id,
        technician_id: slot.technician_id,
        date_key: dateKey,
        block_key: blockKey,
        label: formatSlotRangeWib(slot.slot_start, slot.slot_end),
        slot_start: slot.slot_start,
        slot_end: slot.slot_end,
        is_locked: isLocked,
        has_active_booking: hasActiveBooking,
        is_passed: isPassed,
        is_available:
          !isLocked && !hasActiveBooking && (!realMode || !isPassed),
        travel_buffer_minutes: Number(
          slot.travel_buffer_minutes ?? TRAVEL_BUFFER_MINUTES
        ),
      };
    }),
    { technicianIdFallback: tech.id, activeSlotIds }
  );

  const slotsByDate = new Map<string, ScheduleSlotView[]>();
  for (const view of slotViews) {
    const list = slotsByDate.get(view.date_key) ?? [];
    list.push(view);
    slotsByDate.set(view.date_key, list);
  }

  const days = dates.map((d) => {
    const daySlots = slotsByDate.get(d.dateKey) ?? [];
    const override = dayOverrides[d.dateKey];
    const dayTemplate = workingHours.days[d.weekday];
    const hasUnlockedUnbooked = daySlots.some(
      (s) => !s.is_locked && !s.has_active_booking
    );
    const isDayOff =
      override?.day_off === true
        ? !hasUnlockedUnbooked
        : override?.day_off === false
          ? false
          : daySlots.length === 0 && !dayTemplate.enabled;

    return {
      date_key: d.dateKey,
      label: d.label,
      short_label: d.shortLabel,
      weekday: d.weekday,
      is_today: d.isToday,
      is_tomorrow: d.isTomorrow,
      day_off: isDayOff,
      slots: daySlots,
    };
  });

  return {
    technician_id: tech.id,
    real_mode: realMode,
    working_hours: workingHours,
    weekly_hours_summary: formatWorkingHoursSummary(workingHours),
    dates,
    days,
    slots: slotViews,
  };
}

async function removeOrLockSlotSafely(params: {
  admin: ReturnType<typeof createSupabaseAdmin>;
  slotId: string;
  isReferencedByAnyBooking: boolean;
}) {
  const { admin, slotId, isReferencedByAnyBooking } = params;
  if (isReferencedByAnyBooking) {
    await admin
      .from("availability_slots")
      .update({ is_locked: true })
      .eq("id", slotId);
    return;
  }

  const { error: delErr } = await admin
    .from("availability_slots")
    .delete()
    .eq("id", slotId);

  if (delErr) {
    await admin
      .from("availability_slots")
      .update({ is_locked: true })
      .eq("id", slotId);
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const technicianIdParam =
      url.searchParams.get("technicianId")?.trim() ||
      url.searchParams.get("technician_id")?.trim() ||
      null;

    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;

    const resolved = await resolveTargetTechnician({
      admin,
      authUser,
      technicianIdParam,
    });
    if (resolved.errorResponse) return resolved.errorResponse;

    const realMode = isRealAuthenticatedUser(authUser);
    const payload = await buildTechnicianSchedulePayload({
      admin,
      tech: resolved.tech,
      realMode,
    });

    return apiOk(payload, 200);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load schedule.";
    return apiError(message, "SCHEDULE_FETCH_FAILED", 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await parseJsonBody(request);
    if (!body) {
      return apiError("Invalid JSON request body.", "INVALID_JSON", 400);
    }

    const action = typeof body.action === "string" ? body.action.trim() : "";
    const admin = createSupabaseAdmin();
    const auth = await resolveOptionalAuth(request, admin);
    if (auth.response) return auth.response;
    const authUser = auth.user;
    const realMode = isRealAuthenticatedUser(authUser);

    // Action 1: Save weekly working_hours template & sync Today..+6 WIB slots
    if (action === "save_weekly_template") {
      const validated = validateWorkingHoursPayload(body.working_hours);
      if (!validated) {
        return apiError(
          "Please provide a valid weekly schedule.",
          "INVALID_WORKING_HOURS",
          400
        );
      }

      const techParam =
        typeof body.technician_id === "string" && body.technician_id.trim()
          ? body.technician_id.trim()
          : null;

      const resolved = await resolveTargetTechnician({
        admin,
        authUser,
        technicianIdParam: techParam,
      });
      if (resolved.errorResponse) return resolved.errorResponse;
      const tech = resolved.tech;

      const existingVp =
        tech.verification_profile &&
        typeof tech.verification_profile === "object" &&
        !Array.isArray(tech.verification_profile)
          ? tech.verification_profile
          : {};

      const summary = formatWorkingHoursSummary(validated);
      const mergedVp: Record<string, unknown> = {
        ...existingVp,
        working_hours: validated,
        schedule_day_overrides: {},
      };

      const { error: updateTechErr } = await admin
        .from("technicians")
        .update({
          verification_profile: mergedVp,
          weekly_hours: summary,
        })
        .eq("id", tech.id);

      if (updateTechErr) {
        return apiError(
          updateTechErr.message || "Failed to save weekly working hours.",
          "TECHNICIAN_UPDATE_FAILED",
          500
        );
      }

      // Sync Today..+6 WIB slots while NEVER touching slots with active bookings
      const now = new Date();
      const dates = getNextWibDates(7, now);
      const windowDateSet = new Set(dates.map((d) => d.dateKey));
      const startOfTodayWib = getStartOfTodayWibIso(now);

      const { data: existingRows } = await admin
        .from("availability_slots")
        .select(
          "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
        )
        .eq("technician_id", tech.id)
        .gte("slot_start", startOfTodayWib);

      const windowSlots = ((existingRows ?? []) as AvailabilitySlot[]).filter(
        (s) => windowDateSet.has(getWibDateKey(s.slot_start))
      );
      const allTechSlots = (existingRows ?? []) as AvailabilitySlot[];
      const allTechSlotIds = allTechSlots.map((s) => s.id);
      const activeSlotIds = new Set<string>();
      const referencedSlotIds = new Set<string>();
      let allBookingRefs: Array<{ slot_id?: unknown; status?: unknown }> = [];

      if (allTechSlotIds.length > 0) {
        const { data: bookingRefs } = await admin
          .from("bookings")
          .select("slot_id, status")
          .in("slot_id", allTechSlotIds);

        allBookingRefs = (bookingRefs ?? []) as Array<{
          slot_id?: unknown;
          status?: unknown;
        }>;
        for (const row of allBookingRefs) {
          if (!row.slot_id) continue;
          const sid = String(row.slot_id);
          referencedSlotIds.add(sid);
          if (ALL_ACTIVE_STATUSES.includes(String(row.status) as never)) {
            activeSlotIds.add(sid);
          }
        }
      }

      const { activeBookedSlots, bufferProtectedSlotIds } =
        computeBufferProtectedSlotInfo(allTechSlots, allBookingRefs);

      const slotsByDate = new Map<string, AvailabilitySlot[]>();
      for (const s of windowSlots) {
        const dk = getWibDateKey(s.slot_start);
        const list = slotsByDate.get(dk) ?? [];
        list.push(s);
        slotsByDate.set(dk, list);
      }

      const rowsToInsert: Array<{
        technician_id: string;
        slot_start: string;
        slot_end: string;
        is_locked: boolean;
        travel_buffer_minutes: number;
      }> = [];

      for (const d of dates) {
        const dayCfg = validated.days[d.weekday];
        const desiredBlocks =
          dayCfg?.enabled && dayCfg.blocks.length > 0
            ? sortBlocksChronologically(dayCfg.blocks)
            : [];
        const desiredSet = new Set(desiredBlocks);
        const existingForDate = slotsByDate.get(d.dateKey) ?? [];
        const matchedBlocks = new Set<string>();

        for (const slot of existingForDate) {
          const bk = getWibBlockKeyFromIso(slot.slot_start, slot.slot_end);
          if (activeSlotIds.has(slot.id)) {
            matchedBlocks.add(bk);
            continue;
          }
          if (desiredSet.has(bk)) {
            matchedBlocks.add(bk);
            if (slot.is_locked && !bufferProtectedSlotIds.has(slot.id)) {
              await admin
                .from("availability_slots")
                .update({ is_locked: false })
                .eq("id", slot.id);
            }
          } else {
            await removeOrLockSlotSafely({
              admin,
              slotId: slot.id,
              isReferencedByAnyBooking: referencedSlotIds.has(slot.id),
            });
          }
        }

        for (const block of desiredBlocks) {
          if (matchedBlocks.has(block)) continue;
          const range = wibBlockToIsoRange(d.dateKey, block);
          if (!range) continue;
          rowsToInsert.push({
            technician_id: tech.id,
            slot_start: range.slot_start,
            slot_end: range.slot_end,
            is_locked: overlapsAnyBookedBuffer(
              range.slot_start,
              range.slot_end,
              activeBookedSlots
            ),
            travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
          });
        }
      }

      if (rowsToInsert.length > 0) {
        await admin.from("availability_slots").insert(rowsToInsert);
      }

      const refreshed = await buildTechnicianSchedulePayload({
        admin,
        tech: {
          ...tech,
          weekly_hours: summary,
          verification_profile: mergedVp,
        },
        realMode,
        now,
      });

      return apiOk(refreshed, 200);
    }

    // Action 2: Save single-day override (day_off or custom blocks) within 7-day WIB window
    if (action === "save_day_override") {
      const dateStr = typeof body.date === "string" ? body.date.trim() : "";
      const now = new Date();
      const dates = getNextWibDates(7, now);
      if (!dates.some((d) => d.dateKey === dateStr)) {
        return apiError(
          "Please pick a date within the next 7 days.",
          "INVALID_DATE",
          400
        );
      }

      const dayOff = Boolean(body.day_off);
      const rawBlocks = Array.isArray(body.blocks) ? body.blocks : [];
      const validatedBlocks: string[] = [];

      if (!dayOff) {
        for (const raw of rawBlocks) {
          if (typeof raw !== "string") {
            return apiError(
              "Each time slot must be a valid time range.",
              "INVALID_BLOCK",
              400
            );
          }
          const parsed = parseBlockRange(raw);
          if (!parsed) {
            return apiError(
              "Each time slot must be a valid time range.",
              "INVALID_BLOCK",
              400
            );
          }
          validatedBlocks.push(parsed.normalized);
        }
      }

      const desiredBlocks = dayOff
        ? []
        : sortBlocksChronologically(validatedBlocks);
      const desiredSet = new Set(desiredBlocks);

      const techParam =
        typeof body.technician_id === "string" && body.technician_id.trim()
          ? body.technician_id.trim()
          : null;

      const resolved = await resolveTargetTechnician({
        admin,
        authUser,
        technicianIdParam: techParam,
      });
      if (resolved.errorResponse) return resolved.errorResponse;
      const tech = resolved.tech;
      const startOfTodayWib = getStartOfTodayWibIso(now);

      const { data: existingRows } = await admin
        .from("availability_slots")
        .select(
          "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
        )
        .eq("technician_id", tech.id)
        .gte("slot_start", startOfTodayWib);

      const allTechSlots = (existingRows ?? []) as AvailabilitySlot[];
      const dateSlots = allTechSlots.filter(
        (s) => getWibDateKey(s.slot_start) === dateStr
      );
      const allTechSlotIds = allTechSlots.map((s) => s.id);
      const activeSlotIds = new Set<string>();
      const referencedSlotIds = new Set<string>();
      let allBookingRefs: Array<{ slot_id?: unknown; status?: unknown }> = [];

      if (allTechSlotIds.length > 0) {
        const { data: bookingRefs } = await admin
          .from("bookings")
          .select("slot_id, status")
          .in("slot_id", allTechSlotIds);

        allBookingRefs = (bookingRefs ?? []) as Array<{
          slot_id?: unknown;
          status?: unknown;
        }>;
        for (const row of allBookingRefs) {
          if (!row.slot_id) continue;
          const sid = String(row.slot_id);
          referencedSlotIds.add(sid);
          if (ALL_ACTIVE_STATUSES.includes(String(row.status) as never)) {
            activeSlotIds.add(sid);
          }
        }
      }

      const { activeBookedSlots, bufferProtectedSlotIds } =
        computeBufferProtectedSlotInfo(allTechSlots, allBookingRefs);

      // Reject 409 if any booked slot would be removed or disabled
      for (const slot of dateSlots) {
        if (!activeSlotIds.has(slot.id)) continue;
        const bk = getWibBlockKeyFromIso(slot.slot_start, slot.slot_end);
        if (dayOff || !desiredSet.has(bk)) {
          return apiError(
            "A booked slot cannot be removed.",
            "SLOT_HAS_ACTIVE_BOOKING",
            409
          );
        }
      }

      const matchedBlocks = new Set<string>();
      for (const slot of dateSlots) {
        const bk = getWibBlockKeyFromIso(slot.slot_start, slot.slot_end);
        if (activeSlotIds.has(slot.id)) {
          matchedBlocks.add(bk);
          continue;
        }
        if (desiredSet.has(bk)) {
          matchedBlocks.add(bk);
          if (slot.is_locked && !bufferProtectedSlotIds.has(slot.id)) {
            await admin
              .from("availability_slots")
              .update({ is_locked: false })
              .eq("id", slot.id);
          }
        } else {
          await removeOrLockSlotSafely({
            admin,
            slotId: slot.id,
            isReferencedByAnyBooking: referencedSlotIds.has(slot.id),
          });
        }
      }

      const rowsToInsert: Array<{
        technician_id: string;
        slot_start: string;
        slot_end: string;
        is_locked: boolean;
        travel_buffer_minutes: number;
      }> = [];

      for (const block of desiredBlocks) {
        if (matchedBlocks.has(block)) continue;
        const range = wibBlockToIsoRange(dateStr, block);
        if (!range) continue;
        rowsToInsert.push({
          technician_id: tech.id,
          slot_start: range.slot_start,
          slot_end: range.slot_end,
          is_locked: overlapsAnyBookedBuffer(
            range.slot_start,
            range.slot_end,
            activeBookedSlots
          ),
          travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
        });
      }

      if (rowsToInsert.length > 0) {
        await admin.from("availability_slots").insert(rowsToInsert);
      }

      const existingVp =
        tech.verification_profile &&
        typeof tech.verification_profile === "object" &&
        !Array.isArray(tech.verification_profile)
          ? tech.verification_profile
          : {};
      const existingOverrides = extractDayOverrides(existingVp);
      const nextOverrides: Record<string, ScheduleDayOverride> = {
        ...existingOverrides,
        [dateStr]: {
          day_off: dayOff || desiredBlocks.length === 0,
          blocks: desiredBlocks,
          updated_at: now.toISOString(),
        },
      };
      const mergedVp: Record<string, unknown> = {
        ...existingVp,
        schedule_day_overrides: nextOverrides,
      };

      await admin
        .from("technicians")
        .update({ verification_profile: mergedVp })
        .eq("id", tech.id);

      const refreshed = await buildTechnicianSchedulePayload({
        admin,
        tech: {
          ...tech,
          verification_profile: mergedVp,
        },
        realMode,
        now,
      });

      return apiOk({ date: dateStr, ...refreshed }, 200);
    }

    // Action 2b: Non-destructive Day Off toggle (locks/unlocks open slots only; NEVER touches booked slots)
    if (action === "toggle_day_off") {
      const dateStr = typeof body.date === "string" ? body.date.trim() : "";
      const now = new Date();
      const dates = getNextWibDates(7, now);
      const targetDateOpt = dates.find((d) => d.dateKey === dateStr);
      if (!targetDateOpt) {
        return apiError(
          "Please pick a date within the next 7 days.",
          "INVALID_DATE",
          400
        );
      }

      if (typeof body.day_off !== "boolean") {
        return apiError(
          "day_off must be a boolean.",
          "INVALID_DAY_OFF",
          400
        );
      }
      const dayOff = body.day_off;

      const techParam =
        typeof body.technician_id === "string" && body.technician_id.trim()
          ? body.technician_id.trim()
          : null;

      const resolved = await resolveTargetTechnician({
        admin,
        authUser,
        technicianIdParam: techParam,
      });
      if (resolved.errorResponse) return resolved.errorResponse;
      const tech = resolved.tech;
      const startOfTodayWib = getStartOfTodayWibIso(now);

      const { data: existingRows, error: slotsErr } = await admin
        .from("availability_slots")
        .select(
          "id, technician_id, slot_start, slot_end, is_locked, travel_buffer_minutes"
        )
        .eq("technician_id", tech.id)
        .gte("slot_start", startOfTodayWib);

      if (slotsErr) {
        return apiError(
          "Failed to load availability slots.",
          "DB_QUERY_FAILED",
          500
        );
      }

      const allTechSlots = (existingRows ?? []) as AvailabilitySlot[];
      const dateSlots = allTechSlots.filter(
        (s) => getWibDateKey(s.slot_start) === dateStr
      );
      const allTechSlotIds = allTechSlots.map((s) => s.id);
      const activeSlotIds = new Set<string>();
      let allBookingRefs: Array<{ slot_id?: unknown; status?: unknown }> = [];

      if (allTechSlotIds.length > 0) {
        const { data: bookingRefs, error: bookingRefsErr } = await admin
          .from("bookings")
          .select("slot_id, status")
          .in("slot_id", allTechSlotIds);

        if (bookingRefsErr) {
          return apiError(
            "Failed to verify active bookings for this day.",
            "DB_QUERY_FAILED",
            500
          );
        }

        allBookingRefs = (bookingRefs ?? []) as Array<{
          slot_id?: unknown;
          status?: unknown;
        }>;
        for (const row of allBookingRefs) {
          if (!row.slot_id) continue;
          const sid = String(row.slot_id);
          if (ALL_ACTIVE_STATUSES.includes(String(row.status) as never)) {
            activeSlotIds.add(sid);
          }
        }
      }

      const { activeBookedSlots, bufferProtectedSlotIds } =
        computeBufferProtectedSlotInfo(allTechSlots, allBookingRefs);

      const bookedDateSlots = dateSlots.filter((s) => activeSlotIds.has(s.id));
      const unbookedDateSlots = dateSlots.filter((s) => !activeSlotIds.has(s.id));

      if (dayOff) {
        for (const slot of unbookedDateSlots) {
          if (!slot.is_locked) {
            const { error: lockErr } = await admin
              .from("availability_slots")
              .update({ is_locked: true })
              .eq("id", slot.id);
            if (lockErr) {
              return apiError(
                lockErr.message || "Failed to close open slots for day off.",
                "SLOT_UPDATE_FAILED",
                500
              );
            }
          }
        }
      } else {
        for (const slot of unbookedDateSlots) {
          if (slot.is_locked && !bufferProtectedSlotIds.has(slot.id)) {
            const { error: unlockErr } = await admin
              .from("availability_slots")
              .update({ is_locked: false })
              .eq("id", slot.id);
            if (unlockErr) {
              return apiError(
                unlockErr.message || "Failed to reopen slots for this day.",
                "SLOT_UPDATE_FAILED",
                500
              );
            }
          }
        }

        // If this date had no unbooked slots yet (e.g. off-day from weekly template), materialize standard blocks
        if (unbookedDateSlots.length === 0) {
          const workingHours = resolveWorkingHoursConfig(
            tech.id,
            tech.verification_profile
          );
          const templateBlocks =
            workingHours.days[targetDateOpt.weekday]?.blocks ?? [];
          const desiredBlocks =
            templateBlocks.length > 0
              ? sortBlocksChronologically(templateBlocks)
              : ["08:00-10:00", "10:00-12:00", "13:00-15:00"];
          const existingBlockSet = new Set(
            dateSlots.map((s) => getWibBlockKeyFromIso(s.slot_start, s.slot_end))
          );

          const rowsToInsert: Array<{
            technician_id: string;
            slot_start: string;
            slot_end: string;
            is_locked: boolean;
            travel_buffer_minutes: number;
          }> = [];

          for (const block of desiredBlocks) {
            if (existingBlockSet.has(block)) continue;
            const range = wibBlockToIsoRange(dateStr, block);
            if (!range) continue;
            rowsToInsert.push({
              technician_id: tech.id,
              slot_start: range.slot_start,
              slot_end: range.slot_end,
              is_locked: overlapsAnyBookedBuffer(
                range.slot_start,
                range.slot_end,
                activeBookedSlots
              ),
              travel_buffer_minutes: TRAVEL_BUFFER_MINUTES,
            });
          }

          if (rowsToInsert.length > 0) {
            await admin.from("availability_slots").insert(rowsToInsert);
          }
        }
      }

      const existingVp =
        tech.verification_profile &&
        typeof tech.verification_profile === "object" &&
        !Array.isArray(tech.verification_profile)
          ? tech.verification_profile
          : {};
      const existingOverrides = extractDayOverrides(existingVp);
      const nextOverrides: Record<string, ScheduleDayOverride> = {
        ...existingOverrides,
        [dateStr]: {
          day_off: dayOff,
          blocks: sortBlocksChronologically(
            dateSlots.map((s) => getWibBlockKeyFromIso(s.slot_start, s.slot_end))
          ),
          updated_at: now.toISOString(),
        },
      };
      const mergedVp: Record<string, unknown> = {
        ...existingVp,
        schedule_day_overrides: nextOverrides,
      };

      const { error: updateVpErr } = await admin
        .from("technicians")
        .update({ verification_profile: mergedVp })
        .eq("id", tech.id);

      if (updateVpErr) {
        return apiError(
          updateVpErr.message || "Failed to save day off preference.",
          "TECHNICIAN_UPDATE_FAILED",
          500
        );
      }

      const refreshed = await buildTechnicianSchedulePayload({
        admin,
        tech: {
          ...tech,
          verification_profile: mergedVp,
        },
        realMode,
        now,
      });

      return apiOk(
        {
          date: dateStr,
          day_off: dayOff,
          protected_booked_count: bookedDateSlots.length,
          ...refreshed,
        },
        200
      );
    }

    // Legacy single-slot lock toggle & weekly_hours string update (preserved for G03 & G19)
    const hasSlotUpdate =
      body.slot_id !== undefined || body.is_locked !== undefined;
    const hasWeeklyHoursUpdate = body.weekly_hours !== undefined;

    if (!hasSlotUpdate && !hasWeeklyHoursUpdate) {
      return apiError(
        "Provide slot_id with boolean is_locked, action, and/or technician_id with weekly_hours.",
        "INVALID_SCHEDULE_PAYLOAD",
        400
      );
    }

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

        const { data: techCheck } = await admin
          .from("technicians")
          .select("id, is_verified")
          .eq("id", slot.technician_id)
          .maybeSingle();
        if (techCheck && !Boolean(techCheck.is_verified)) {
          return apiError(
            "Your technician account must be verified before managing schedule settings.",
            "TECHNICIAN_NOT_VERIFIED",
            403
          );
        }
      } else {
        const anonBlocked = assertAnonymousPilotScope({
          technicianId: slot.technician_id,
        });
        if (anonBlocked) return anonBlocked;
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
        .select("id, user_id, is_verified")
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
      if (authUser) {
        if (String(techMatch.user_id) !== authUser.id) {
          return apiError(
            "You do not have permission to update another technician's weekly hours.",
            "FORBIDDEN",
            403
          );
        }
        if (!Boolean(techMatch.is_verified)) {
          return apiError(
            "Your technician account must be verified before managing schedule settings.",
            "TECHNICIAN_NOT_VERIFIED",
            403
          );
        }
      } else {
        const anonBlocked = assertAnonymousTechnicianPilotScope(techMatch);
        if (anonBlocked) return anonBlocked;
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

export type { WorkingHoursConfig };
