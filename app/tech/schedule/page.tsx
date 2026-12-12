"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock,
  Lock,
  Plus,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { TechPendingVerificationGate } from "@/components/TechPendingVerificationGate";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { isTechnicianPendingVerification } from "@/lib/auth";
import { FALLBACK_TECHNICIANS } from "@/lib/demoFallback";
import {
  STANDARD_WIB_BLOCKS,
  WEEKDAY_KEYS,
  WEEKDAY_LABELS,
  buildDefaultWorkingHoursForTechnician,
  formatBlockLabel,
  isRealAuthenticatedUser,
  sortBlocksChronologically,
  type ScheduleSlotView,
  type WeekdayKey,
  type WorkingHoursConfig,
  type WorkingHoursMode,
} from "@/lib/scheduleConfig";

interface ScheduleDayPayload {
  date_key: string;
  label: string;
  short_label: string;
  weekday: WeekdayKey;
  is_today: boolean;
  is_tomorrow: boolean;
  day_off: boolean;
  slots: ScheduleSlotView[];
}

interface ScheduleApiResponse {
  ok: boolean;
  error?: string;
  data?: {
    technician_id: string;
    real_mode: boolean;
    working_hours: WorkingHoursConfig;
    weekly_hours_summary: string;
    days: ScheduleDayPayload[];
  };
}

const MODE_OPTIONS: Array<{ id: WorkingHoursMode; label: string }> = [
  { id: "same_every_day", label: "Same every day" },
  { id: "weekdays_weekend", label: "Weekdays & Weekends" },
  { id: "custom", label: "Custom per day" },
];

const WEEKDAYS: readonly WeekdayKey[] = ["mon", "tue", "wed", "thu", "fri"];
const WEEKENDS: readonly WeekdayKey[] = ["sat", "sun"];

export default function TechSchedulePage() {
  const { authUser, authFetch, selectedTechId } = useDemoApp();

  const isPendingVerification = isTechnicianPendingVerification(authUser);
  const isRealTechnician = authUser?.role === "technician";
  const ownTechId = isRealTechnician
    ? authUser.technicianId || null
    : selectedTechId || FALLBACK_TECHNICIANS[0].id;

  const [loading, setLoading] = useState(
    () => !isPendingVerification && Boolean(ownTechId)
  );
  const [serverRealMode, setServerRealMode] = useState<boolean | null>(null);
  const realMode = serverRealMode ?? isRealAuthenticatedUser(authUser);
  const [workingHours, setWorkingHours] = useState<WorkingHoursConfig>(() =>
    buildDefaultWorkingHoursForTechnician(
      ownTechId || FALLBACK_TECHNICIANS[0].id
    )
  );
  const [days, setDays] = useState<ScheduleDayPayload[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>("");
  const [customDay, setCustomDay] = useState<WeekdayKey>("mon");
  const [savingWeekly, setSavingWeekly] = useState(false);
  const [weeklySavedToast, setWeeklySavedToast] = useState(false);
  const [savingDay, setSavingDay] = useState(false);
  const [savingSlotId, setSavingSlotId] = useState<string | null>(null);
  const [addSlotOpen, setAddSlotOpen] = useState(false);
  const [optimisticSlotLocks, setOptimisticSlotLocks] = useState<
    Record<string, boolean>
  >({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isPendingVerification || !ownTechId) return;
    let active = true;
    authFetch(
      `/api/schedule?technicianId=${encodeURIComponent(ownTechId)}`,
      { cache: "no-store" }
    )
      .then((res) =>
        res
          .json()
          .catch(() => null)
          .then((json: ScheduleApiResponse | null) => ({ ok: res.ok, json }))
      )
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok || !json?.ok || !json.data) {
          setErrorMsg(json?.error || "Could not load your schedule right now.");
          return;
        }
        setServerRealMode(Boolean(json.data.real_mode));
        setWorkingHours(json.data.working_hours);
        setDays(json.data.days);
        setOptimisticSlotLocks({});
        setErrorMsg(null);
        setSelectedDateKey((prev) =>
          json.data?.days.some((d) => d.date_key === prev)
            ? prev
            : json.data?.days[0]?.date_key || prev
        );
      })
      .catch(() => {
        if (active) {
          setErrorMsg("Could not load your schedule right now.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authFetch, isPendingVerification, ownTechId]);

  if (isPendingVerification) {
    return <TechPendingVerificationGate />;
  }

  const activeDay =
    days.find((d) => d.date_key === selectedDateKey) || days[0] || null;

  function applyModeChange(nextMode: WorkingHoursMode) {
    setWeeklySavedToast(false);
    setWorkingHours((prev) => {
      if (nextMode === "same_every_day") {
        const refBlocks =
          prev.days.mon.blocks.length > 0
            ? prev.days.mon.blocks
            : ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"];
        const nextDays = { ...prev.days };
        for (const k of WEEKDAY_KEYS) {
          nextDays[k] = {
            enabled: prev.days[k].enabled,
            blocks: prev.days[k].enabled ? [...refBlocks] : [],
          };
        }
        return { ...prev, mode: nextMode, days: nextDays };
      }
      if (nextMode === "weekdays_weekend") {
        const wdBlocks =
          prev.days.mon.blocks.length > 0
            ? prev.days.mon.blocks
            : ["08:00-10:00", "10:00-12:00", "13:00-15:00", "15:00-17:00"];
        const weBlocks =
          prev.days.sat.blocks.length > 0
            ? prev.days.sat.blocks
            : ["08:00-10:00", "10:00-12:00"];
        const nextDays = { ...prev.days };
        for (const k of WEEKDAYS) {
          nextDays[k] = {
            enabled: prev.days[k].enabled,
            blocks: prev.days[k].enabled ? [...wdBlocks] : [],
          };
        }
        for (const k of WEEKENDS) {
          nextDays[k] = {
            enabled: prev.days[k].enabled,
            blocks: prev.days[k].enabled ? [...weBlocks] : [],
          };
        }
        return { ...prev, mode: nextMode, days: nextDays };
      }
      return { ...prev, mode: nextMode };
    });
  }

  function toggleWeekdayEnabled(dayKey: WeekdayKey) {
    setWeeklySavedToast(false);
    setWorkingHours((prev) => {
      const current = prev.days[dayKey];
      const nextEnabled = !current.enabled;
      const fallbackBlocks =
        prev.days.mon.blocks.length > 0
          ? prev.days.mon.blocks
          : ["08:00-10:00", "10:00-12:00", "13:00-15:00"];
      return {
        ...prev,
        days: {
          ...prev.days,
          [dayKey]: {
            enabled: nextEnabled,
            blocks: nextEnabled
              ? current.blocks.length > 0
                ? current.blocks
                : [...fallbackBlocks]
              : [],
          },
        },
      };
    });
  }

  function toggleTemplateBlock(targetKeys: readonly WeekdayKey[], block: string) {
    setWeeklySavedToast(false);
    setWorkingHours((prev) => {
      const refKey =
        targetKeys.find((k) => prev.days[k].enabled) || targetKeys[0];
      const hasBlock = prev.days[refKey].blocks.includes(block);
      const baseBlocks = prev.days[refKey].blocks;
      const nextBlocks = hasBlock
        ? baseBlocks.filter((b) => b !== block)
        : sortBlocksChronologically([...baseBlocks, block]);

      const nextDays = { ...prev.days };
      for (const k of targetKeys) {
        if (!prev.days[k].enabled && targetKeys.length > 1) continue;
        nextDays[k] = {
          enabled: nextBlocks.length > 0,
          blocks: [...nextBlocks],
        };
      }
      return { ...prev, days: nextDays };
    });
  }

  async function handleSaveWeeklyHours() {
    if (!ownTechId || savingWeekly) return;
    setSavingWeekly(true);
    setErrorMsg(null);
    setWeeklySavedToast(false);
    try {
      const res = await authFetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_weekly_template",
          technician_id: ownTechId,
          working_hours: workingHours,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | ScheduleApiResponse
        | null;
      if (!res.ok || !json?.ok || !json.data) {
        setErrorMsg(json?.error || "Could not save weekly hours.");
        return;
      }
      setWorkingHours(json.data.working_hours);
      setDays(json.data.days);
      setOptimisticSlotLocks({});
      setWeeklySavedToast(true);
    } catch {
      setErrorMsg("Could not save weekly hours.");
    } finally {
      setSavingWeekly(false);
    }
  }

  async function handleSaveDayOverride(
    dateKey: string,
    dayOff: boolean,
    blocks: string[]
  ) {
    if (!ownTechId || savingDay) return;
    setSavingDay(true);
    setErrorMsg(null);
    try {
      const res = await authFetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_day_override",
          technician_id: ownTechId,
          date: dateKey,
          day_off: dayOff,
          blocks,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | ScheduleApiResponse
        | null;
      if (!res.ok || !json?.ok || !json.data) {
        setErrorMsg(json?.error || "Could not update this day's schedule.");
        return;
      }
      setDays(json.data.days);
      setOptimisticSlotLocks({});
      setAddSlotOpen(false);
    } catch {
      setErrorMsg("Could not update this day's schedule.");
    } finally {
      setSavingDay(false);
    }
  }

  async function handleToggleSlotLock(slot: ScheduleSlotView) {
    if (!ownTechId || savingSlotId) return;
    if (slot.has_active_booking) {
      setErrorMsg("A booked slot cannot be removed.");
      return;
    }
    if (realMode && slot.is_passed) return;

    const currentLocked =
      typeof optimisticSlotLocks[slot.id] === "boolean"
        ? optimisticSlotLocks[slot.id]
        : slot.is_locked;
    const nextLocked = !currentLocked;

    setErrorMsg(null);
    setSavingSlotId(slot.id);
    setOptimisticSlotLocks((prev) => ({ ...prev, [slot.id]: nextLocked }));

    try {
      const res = await authFetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slot_id: slot.id,
          technician_id: ownTechId,
          is_locked: nextLocked,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { slot?: { is_locked?: boolean } | null };
      } | null;

      if (!res.ok || !json?.ok) {
        setOptimisticSlotLocks((prev) => ({
          ...prev,
          [slot.id]: currentLocked,
        }));
        setErrorMsg(json?.error || "Could not update this time slot.");
        return;
      }

      const confirmedLocked =
        typeof json.data?.slot?.is_locked === "boolean"
          ? json.data.slot.is_locked
          : nextLocked;
      setOptimisticSlotLocks((prev) => ({
        ...prev,
        [slot.id]: confirmedLocked,
      }));
      setDays((prev) =>
        prev.map((d) => ({
          ...d,
          slots: d.slots.map((s) =>
            s.id === slot.id
              ? {
                  ...s,
                  is_locked: confirmedLocked,
                  is_available:
                    !confirmedLocked &&
                    !s.has_active_booking &&
                    (!realMode || !s.is_passed),
                }
              : s
          ),
        }))
      );
    } catch {
      setOptimisticSlotLocks((prev) => ({
        ...prev,
        [slot.id]: currentLocked,
      }));
      setErrorMsg("Could not update this time slot.");
    } finally {
      setSavingSlotId(null);
    }
  }

  function renderBlockChips(
    targetKeys: readonly WeekdayKey[],
    activeBlocks: string[]
  ) {
    const allBlocks = sortBlocksChronologically([
      ...STANDARD_WIB_BLOCKS,
      ...activeBlocks,
    ]);
    return (
      <div className="flex flex-wrap gap-1.5">
        {allBlocks.map((block) => {
          const selected = activeBlocks.includes(block);
          return (
            <button
              key={block}
              type="button"
              onClick={() => toggleTemplateBlock(targetKeys, block)}
              className={`inline-flex h-9 items-center rounded-xl border px-3 text-[12px] font-bold transition-colors ${
                selected
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {formatBlockLabel(block)}
            </button>
          );
        })}
      </div>
    );
  }

  const sameDayRefBlocks =
    WEEKDAY_KEYS.map((k) => workingHours.days[k]).find((d) => d.enabled)
      ?.blocks ?? [];
  const weekdayRefBlocks =
    WEEKDAYS.map((k) => workingHours.days[k]).find((d) => d.enabled)?.blocks ??
    [];
  const weekendRefBlocks =
    WEEKENDS.map((k) => workingHours.days[k]).find((d) => d.enabled)?.blocks ??
    [];

  const activeDayBlockKeys = new Set(
    (activeDay?.slots ?? []).map((s) => s.block_key)
  );
  const addableStandardBlocks = STANDARD_WIB_BLOCKS.filter(
    (b) => !activeDayBlockKeys.has(b)
  );

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 pr-[84px]">
        <Link
          href="/tech/jobs"
          aria-label="Back to technician jobs"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
          <CalendarDays size={13} strokeWidth={1.65} />
          <span>30-min travel buffer</span>
        </span>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
        My Schedule
      </h1>
      <p className="mt-0.5 text-left text-[12px] text-[var(--text-secondary)]">
        Set your weekly hours and fine-tune availability for the next 7 days.
      </p>

      {errorMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-left text-[12px] font-semibold text-[var(--danger-title)]">
          <AlertTriangle
            size={15}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0"
          />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6">
          <ToolParadeLoader size="sm" label="Loading your schedule..." />
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {/* Section 1: Weekly Hours */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                Weekly Hours
              </h2>
              {weeklySavedToast && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
                  <Check size={12} strokeWidth={2.2} />
                  <span>Saved</span>
                </span>
              )}
            </div>

            {/* 3 Preset Pills */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {MODE_OPTIONS.map((opt) => {
                const active = workingHours.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyModeChange(opt.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
                      active
                        ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Mon-Sun Day Toggles */}
            <div className="mt-3 grid grid-cols-7 gap-1">
              {WEEKDAY_KEYS.map((dayKey) => {
                const cfg = workingHours.days[dayKey];
                const isCustomFocus =
                  workingHours.mode === "custom" && customDay === dayKey;
                return (
                  <button
                    key={dayKey}
                    type="button"
                    onClick={() => {
                      if (workingHours.mode === "custom") {
                        setCustomDay(dayKey);
                      } else {
                        toggleWeekdayEnabled(dayKey);
                      }
                    }}
                    className={`flex h-10 flex-col items-center justify-center rounded-xl border text-[11px] font-bold transition-colors ${
                      isCustomFocus
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : cfg.enabled
                          ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <span>{WEEKDAY_LABELS[dayKey]}</span>
                    <span className="text-[9px] font-semibold opacity-80">
                      {cfg.enabled ? `${cfg.blocks.length}` : "Off"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 2-Hour Block Chips by Mode */}
            <div className="mt-3.5 space-y-3">
              {workingHours.mode === "same_every_day" && (
                <div>
                  <p className="mb-1.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                    Active 2-hour windows for open days
                  </p>
                  {renderBlockChips(WEEKDAY_KEYS, sameDayRefBlocks)}
                </div>
              )}

              {workingHours.mode === "weekdays_weekend" && (
                <>
                  <div>
                    <p className="mb-1.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                      Mon – Fri windows
                    </p>
                    {renderBlockChips(WEEKDAYS, weekdayRefBlocks)}
                  </div>
                  <div>
                    <p className="mb-1.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                      Sat – Sun windows
                    </p>
                    {renderBlockChips(WEEKENDS, weekendRefBlocks)}
                  </div>
                </>
              )}

              {workingHours.mode === "custom" && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-bold text-[var(--text-primary)]">
                      {WEEKDAY_LABELS[customDay]} availability
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleWeekdayEnabled(customDay)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        workingHours.days[customDay].enabled
                          ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {workingHours.days[customDay].enabled ? "Open" : "Day off"}
                    </button>
                  </div>
                  {workingHours.days[customDay].enabled ? (
                    renderBlockChips(
                      [customDay],
                      workingHours.days[customDay].blocks
                    )
                  ) : (
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      Marked off. Tap above to open {WEEKDAY_LABELS[customDay]}.
                    </p>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={savingWeekly}
              onClick={() => void handleSaveWeeklyHours()}
              className="mt-4 flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white transition-opacity disabled:opacity-60"
            >
              {savingWeekly ? "Saving Weekly Hours..." : "Save Weekly Hours"}
            </button>
          </section>

          {/* Section 2: Upcoming 7 Days */}
          <section className="space-y-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                Upcoming 7 Days
              </h2>
              {activeDay && (
                <button
                  type="button"
                  disabled={savingDay}
                  onClick={() => {
                    const nextOff = !activeDay.day_off;
                    const templateBlocks =
                      workingHours.days[activeDay.weekday]?.blocks ?? [];
                    const restoreBlocks =
                      templateBlocks.length > 0
                        ? templateBlocks
                        : ["08:00-10:00", "10:00-12:00", "13:00-15:00"];
                    void handleSaveDayOverride(
                      activeDay.date_key,
                      nextOff,
                      nextOff ? [] : restoreBlocks
                    );
                  }}
                  className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-[11.5px] font-bold transition-colors disabled:opacity-60 ${
                    activeDay.day_off
                      ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {activeDay.day_off ? "Day off · On" : "Day off"}
                </button>
              )}
            </div>

            {/* 7-Day Horizontal Date Strip */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {days.map((d) => {
                const selected = activeDay?.date_key === d.date_key;
                const openCount = d.slots.filter((s) => {
                  const locked =
                    typeof optimisticSlotLocks[s.id] === "boolean"
                      ? optimisticSlotLocks[s.id]
                      : s.is_locked;
                  return (
                    !locked &&
                    !s.has_active_booking &&
                    (!realMode || !s.is_passed)
                  );
                }).length;
                return (
                  <button
                    key={d.date_key}
                    type="button"
                    onClick={() => {
                      setSelectedDateKey(d.date_key);
                      setAddSlotOpen(false);
                      setErrorMsg(null);
                    }}
                    className={`flex min-w-[78px] shrink-0 flex-col items-center justify-center rounded-xl border px-2.5 py-2 text-center transition-colors ${
                      selected
                        ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span className="text-[12px] font-bold">{d.label}</span>
                    <span
                      className={`mt-0.5 text-[10px] font-semibold ${
                        selected
                          ? "text-white/80"
                          : d.day_off
                            ? "text-[var(--text-secondary)]"
                            : "text-[var(--success-fg)]"
                      }`}
                    >
                      {d.day_off
                        ? "Off"
                        : openCount > 0
                          ? `${openCount} open`
                          : "0 open"}
                    </span>
                  </button>
                );
              })}
            </div>

            {!realMode && (
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                Demo preview — all time slots stay open.
              </p>
            )}

            {/* Selected Day Slots */}
            {activeDay && (
              <div className="space-y-2">
                {activeDay.slots.length === 0 ? (
                  <div
                    data-testid="tech-schedule-empty"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
                  >
                    <p className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                      {activeDay.day_off
                        ? `${activeDay.label} is marked as a day off`
                        : `No slots open for ${activeDay.label}`}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                      Use Add slot below to open a 2-hour window for this day.
                    </p>
                  </div>
                ) : (
                  activeDay.slots.map((slot) => {
                    const effectiveLocked =
                      typeof optimisticSlotLocks[slot.id] === "boolean"
                        ? optimisticSlotLocks[slot.id]
                        : slot.is_locked;
                    const isBooked = slot.has_active_booking;
                    const isPassedReadOnly = realMode && slot.is_passed;
                    const busy = savingSlotId === slot.id;

                    return (
                      <div
                        key={slot.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 ${
                          isPassedReadOnly ? "opacity-55" : ""
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Clock
                              size={14}
                              strokeWidth={1.75}
                              className="text-[var(--accent-primary)]"
                            />
                            <span className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                              {slot.label}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                            {isBooked
                              ? "Reserved by an active booking"
                              : isPassedReadOnly
                                ? "Time window has passed"
                                : effectiveLocked
                                  ? "Blocked for offline work"
                                  : "Open for homeowner bookings"}
                          </div>
                        </div>

                        {isBooked ? (
                          <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 text-[11.5px] font-bold text-[var(--success-fg)]">
                            <Lock size={12} strokeWidth={2} />
                            <span>Booked</span>
                          </span>
                        ) : isPassedReadOnly ? (
                          <span className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                            Passed
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-testid={`schedule-slot-toggle-${slot.id}`}
                            disabled={busy}
                            onClick={() => void handleToggleSlotLock(slot)}
                            className={`inline-flex h-8 shrink-0 items-center justify-center rounded-lg border px-3 text-[11.5px] font-bold transition-colors disabled:opacity-60 ${
                              effectiveLocked
                                ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            {busy
                              ? "Saving..."
                              : effectiveLocked
                                ? "Blocked"
                                : "Open"}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}

                {/* + Add slot */}
                {addableStandardBlocks.length > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={savingDay}
                      onClick={() => setAddSlotOpen((v) => !v)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                    >
                      <Plus size={14} strokeWidth={2} />
                      <span>Add slot</span>
                    </button>

                    {addSlotOpen && (
                      <div className="mt-2 flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3">
                        {addableStandardBlocks.map((block) => (
                          <button
                            key={block}
                            type="button"
                            disabled={savingDay}
                            onClick={() => {
                              const currentBlocks = activeDay.slots.map(
                                (s) => s.block_key
                              );
                              void handleSaveDayOverride(
                                activeDay.date_key,
                                false,
                                sortBlocksChronologically([
                                  ...currentBlocks,
                                  block,
                                ])
                              );
                            }}
                            className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                          >
                            + {formatBlockLabel(block)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
