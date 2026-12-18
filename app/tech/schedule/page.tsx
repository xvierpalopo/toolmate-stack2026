"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import {
  localizeScheduleDay,
  localizeWeekday,
  resolveText,
} from "@/lib/demoLocalization";
import { TechPendingVerificationGate } from "@/components/TechPendingVerificationGate";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { isTechnicianPendingVerification } from "@/lib/auth";
import { FALLBACK_TECHNICIANS } from "@/lib/demoFallback";
import {
  STANDARD_WIB_BLOCKS,
  WEEKDAY_KEYS,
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

const MODE_OPTIONS: Array<{ id: WorkingHoursMode; label: string; labelId: string }> = [
  { id: "same_every_day", label: "Same every day", labelId: "Sama setiap hari" },
  { id: "weekdays_weekend", label: "Weekdays & Weekends", labelId: "Hari kerja & akhir pekan" },
  { id: "custom", label: "Custom per day", labelId: "Atur per hari" },
];

const LOAD_ERROR = bi(
  "Could not load your schedule right now.",
  "Jadwal belum bisa dimuat sekarang."
);
const WEEKLY_ERROR = bi(
  "Could not save weekly hours.",
  "Jam kerja mingguan belum bisa disimpan."
);
const DAY_ERROR = bi(
  "Could not update this day's schedule.",
  "Jadwal hari ini belum bisa diperbarui."
);
const SLOT_ERROR = bi(
  "Could not update this time slot.",
  "Jadwal ini belum bisa diperbarui."
);

const WEEKDAYS: readonly WeekdayKey[] = ["mon", "tue", "wed", "thu", "fri"];
const WEEKENDS: readonly WeekdayKey[] = ["sat", "sun"];

export default function TechSchedulePage() {
  const { authUser, authFetch, selectedTechId } = useDemoApp();
  const { t, tr, locale } = useLanguage();

  const isPendingVerification = isTechnicianPendingVerification(authUser);
  const isRealTechnician = authUser?.role === "technician";
  const ownTechId = isRealTechnician
    ? authUser.technicianId || null
    : selectedTechId || FALLBACK_TECHNICIANS[0].id;

  const [loading, setLoading] = useState(
    () => !isPendingVerification && Boolean(ownTechId)
  );
  const dateStripRef = useRef<HTMLDivElement | null>(null);
  const [dateStripScroll, setDateStripScroll] = useState<{
    canLeft: boolean;
    canRight: boolean;
  }>({ canLeft: false, canRight: false });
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
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );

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
          setErrorMsg(json?.error || LOAD_ERROR);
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
          setErrorMsg(LOAD_ERROR);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authFetch, isPendingVerification, ownTechId]);

  const syncDateStripScroll = useCallback(() => {
    const el = dateStripRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const nextCanLeft = el.scrollLeft > 2;
    const nextCanRight = maxScroll > 2 && el.scrollLeft < maxScroll - 2;
    setDateStripScroll((prev) =>
      prev.canLeft === nextCanLeft && prev.canRight === nextCanRight
        ? prev
        : { canLeft: nextCanLeft, canRight: nextCanRight }
    );
  }, []);

  const scrollDateStrip = useCallback((direction: -1 | 1) => {
    const el = dateStripRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 180, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (isPendingVerification) return;
    const el = dateStripRef.current;
    if (!el) return;

    const rafId = window.requestAnimationFrame(() => {
      syncDateStripScroll();
    });

    const handleWheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const atStart = el.scrollLeft <= 0 && event.deltaY < 0;
      const atEnd =
        el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 &&
        event.deltaY > 0;
      if (atStart || atEnd) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY;
      syncDateStripScroll();
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("resize", syncDateStripScroll);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("wheel", handleWheel);
      window.removeEventListener("resize", syncDateStripScroll);
    };
  }, [days.length, isPendingVerification, loading, syncDateStripScroll]);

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
        setErrorMsg(json?.error || WEEKLY_ERROR);
        return;
      }
      setWorkingHours(json.data.working_hours);
      setDays(json.data.days);
      setOptimisticSlotLocks({});
      setWeeklySavedToast(true);
    } catch {
      setErrorMsg(WEEKLY_ERROR);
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
        setErrorMsg(json?.error || DAY_ERROR);
        return;
      }
      setDays(json.data.days);
      setOptimisticSlotLocks({});
      setAddSlotOpen(false);
    } catch {
      setErrorMsg(DAY_ERROR);
    } finally {
      setSavingDay(false);
    }
  }

  async function handleToggleDayOff(dateKey: string, nextOff: boolean) {
    if (!ownTechId || savingDay) return;
    const previousDays = days;
    const previousOptimisticLocks = optimisticSlotLocks;
    const targetDay = days.find((d) => d.date_key === dateKey);
    const affectedSlotIds = new Set((targetDay?.slots ?? []).map((s) => s.id));

    setSavingDay(true);
    setErrorMsg(null);
    if (nextOff) {
      setAddSlotOpen(false);
    }

    // Optimistic 0-lag update: lock/unlock only unbooked slots, never touch booked slots
    setOptimisticSlotLocks((prev) => {
      const next = { ...prev };
      for (const sid of affectedSlotIds) {
        delete next[sid];
      }
      return next;
    });
    setDays((prev) =>
      prev.map((d) =>
        d.date_key !== dateKey
          ? d
          : {
              ...d,
              day_off: nextOff,
              slots: d.slots.map((s) =>
                s.has_active_booking
                  ? s
                  : {
                      ...s,
                      is_locked: nextOff,
                      is_available:
                        !nextOff && (!realMode || !s.is_passed),
                    }
              ),
            }
      )
    );

    try {
      const res = await authFetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_day_off",
          technician_id: ownTechId,
          date: dateKey,
          day_off: nextOff,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | ScheduleApiResponse
        | null;
      if (!res.ok || !json?.ok || !json.data) {
        setDays(previousDays);
        setOptimisticSlotLocks(previousOptimisticLocks);
        setErrorMsg(json?.error || DAY_ERROR);
        return;
      }
      setDays(json.data.days);
      setOptimisticSlotLocks({});
    } catch {
      setDays(previousDays);
      setOptimisticSlotLocks(previousOptimisticLocks);
      setErrorMsg(DAY_ERROR);
    } finally {
      setSavingDay(false);
    }
  }

  async function handleToggleSlotLock(slot: ScheduleSlotView) {
    if (!ownTechId || savingSlotId || activeDay?.day_off) return;
    if (slot.has_active_booking) {
      setErrorMsg(
        bi(
          "A booked slot cannot be removed.",
          "Jadwal yang sudah dipesan tidak bisa dihapus."
        )
      );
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
        setErrorMsg(json?.error || SLOT_ERROR);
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
      setErrorMsg(SLOT_ERROR);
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
  const activeDayBookedCount = (activeDay?.slots ?? []).filter(
    (s) => s.has_active_booking
  ).length;
  const activeDayOpenCount = (activeDay?.slots ?? []).filter((s) => {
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
    <div
      data-i18n-native="true"
      className="flex w-full min-w-0 flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28"
    >
      {/* Top Bar: back button only; the Demo pill owns the right edge */}
      <div className="flex min-h-9 items-center pr-[96px]">
        <Link
          href="/tech/jobs"
          aria-label={tr("Back to technician jobs", "Kembali ke daftar tugas")}
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
        {tr("My Schedule", "Jadwal Saya")}
      </h1>
      <p className="mt-0.5 text-left text-[12px] text-[var(--text-secondary)]">
        {tr(
          "Set your weekly hours and choose days off for the next 7 days.",
          "Atur jam kerja mingguan dan pilih hari libur untuk 7 hari ke depan."
        )}
      </p>
      <span
        data-testid="tech-schedule-travel-buffer"
        className="mt-2 inline-flex h-7 max-w-full items-center gap-1 self-start whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-secondary)]"
      >
        <CalendarDays size={13} strokeWidth={1.65} className="shrink-0" />
        <span>{t("schedule.travelBuffer")}</span>
      </span>

      {errorMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-left text-[12px] font-semibold text-[var(--danger-title)]">
          <AlertTriangle
            size={15}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0"
          />
          <span>{resolveText(locale, errorMsg)}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6">
          <ToolParadeLoader
            size="sm"
            label={tr("Loading your schedule...", "Memuat jadwal Anda...")}
          />
        </div>
      ) : (
        <div className="mt-4 min-w-0 space-y-5">
          {/* Section 1: Weekly Hours */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                {tr("Weekly Hours", "Jam Kerja Mingguan")}
              </h2>
              {weeklySavedToast && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
                  <Check size={12} strokeWidth={2.2} />
                  <span>{tr("Saved", "Tersimpan")}</span>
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
                    {locale === "id" ? opt.labelId : opt.label}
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
                    <span>{localizeWeekday(locale, dayKey)}</span>
                    <span className="text-[9px] font-semibold opacity-80">
                      {cfg.enabled ? `${cfg.blocks.length}` : tr("Off", "Libur")}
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
                    {tr(
                      "Active 2-hour windows for open days",
                      "Jam kerja aktif (per 2 jam) untuk hari buka"
                    )}
                  </p>
                  {renderBlockChips(WEEKDAY_KEYS, sameDayRefBlocks)}
                </div>
              )}

              {workingHours.mode === "weekdays_weekend" && (
                <>
                  <div>
                    <p className="mb-1.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                      {t("schedule.weekdayHours")}
                    </p>
                    {renderBlockChips(WEEKDAYS, weekdayRefBlocks)}
                  </div>
                  <div>
                    <p className="mb-1.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                      {t("schedule.weekendHours")}
                    </p>
                    {renderBlockChips(WEEKENDS, weekendRefBlocks)}
                  </div>
                </>
              )}

              {workingHours.mode === "custom" && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-bold text-[var(--text-primary)]">
                      {tr(
                        `${localizeWeekday(locale, customDay)} availability`,
                        `Ketersediaan ${localizeWeekday(locale, customDay)}`
                      )}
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
                      {workingHours.days[customDay].enabled
                        ? tr("Open", "Buka")
                        : tr("Day off", "Libur")}
                    </button>
                  </div>
                  {workingHours.days[customDay].enabled ? (
                    renderBlockChips(
                      [customDay],
                      workingHours.days[customDay].blocks
                    )
                  ) : (
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      {tr(
                        `Marked off. Tap above to open ${localizeWeekday(locale, customDay)}.`,
                        `Ditandai libur. Ketuk di atas untuk membuka ${localizeWeekday(locale, customDay)}.`
                      )}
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
              {savingWeekly
                ? tr("Saving...", "Menyimpan…")
                : tr("Save", "Simpan")}
            </button>
          </section>

          {/* Section 2: Upcoming 7 Days */}
          <section className="min-w-0 space-y-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <h2 className="truncate font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                {tr("Upcoming 7 Days", "7 Hari ke Depan")}
              </h2>
              {(dateStripScroll.canLeft || dateStripScroll.canRight) && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => scrollDateStrip(-1)}
                    disabled={!dateStripScroll.canLeft}
                    aria-label={tr("Previous dates", "Tanggal sebelumnya")}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35"
                  >
                    <ChevronLeft size={14} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollDateStrip(1)}
                    disabled={!dateStripScroll.canRight}
                    aria-label={tr("More dates", "Tanggal berikutnya")}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35"
                  >
                    <ChevronRight size={14} strokeWidth={2} />
                  </button>
                </div>
              )}
            </div>

            {/* 7-Day Horizontal Date Strip */}
            <div
              ref={dateStripRef}
              onScroll={syncDateStripScroll}
              className="flex min-w-0 max-w-full gap-2 overflow-x-auto pb-1 touch-pan-x scroll-smooth"
            >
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
                const bookedCount = d.slots.filter(
                  (s) => s.has_active_booking
                ).length;
                return (
                  <button
                    key={d.date_key}
                    type="button"
                    data-testid={`schedule-date-pill-${d.date_key}`}
                    data-day-off={d.day_off ? "true" : "false"}
                    onClick={() => {
                      setSelectedDateKey(d.date_key);
                      setAddSlotOpen(false);
                      setErrorMsg(null);
                    }}
                    className={`relative flex min-w-[78px] shrink-0 flex-col items-center justify-center rounded-xl border px-2.5 py-2 text-center transition-colors ${
                      selected
                        ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                        : d.day_off
                          ? "border-dashed border-[var(--accent-border)] bg-[var(--accent-tint)]/50 text-[var(--text-primary)] hover:bg-[var(--accent-tint)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {d.day_off && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full ${
                          selected ? "bg-[#FF8A80]" : "bg-[var(--accent-primary)]"
                        }`}
                      />
                    )}
                    <span className="text-[12px] font-bold">
                      {localizeScheduleDay(locale, d)}
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] font-semibold ${
                        selected
                          ? d.day_off
                            ? "text-[#FFCBC6]"
                            : "text-white/80"
                          : d.day_off
                            ? "text-[var(--accent-primary)]"
                            : "text-[var(--success-fg)]"
                      }`}
                    >
                      {d.day_off
                        ? bookedCount > 0
                          ? tr(`Off · ${bookedCount} booked`, `Libur · ${bookedCount} isi`)
                          : tr("Day Off", "Libur")
                        : tr(`${openCount} open`, `${openCount} buka`)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Header + Hari Libur / Day Off Switch */}
            {activeDay && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                    {localizeScheduleDay(locale, activeDay)}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {activeDay.day_off
                      ? activeDayBookedCount > 0
                        ? tr(
                            `Day Off · ${activeDayBookedCount} booked protected`,
                            `Hari Libur · ${activeDayBookedCount} pesanan tetap jalan`
                          )
                        : tr("Day Off · Closed for new orders", "Hari Libur · Tutup pesanan baru")
                      : tr(
                          `${activeDayOpenCount} open slot${activeDayOpenCount === 1 ? "" : "s"}`,
                          `${activeDayOpenCount} jadwal terbuka`
                        )}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={activeDay.day_off}
                  data-testid="tech-schedule-day-off-toggle"
                  disabled={savingDay}
                  onClick={() =>
                    void handleToggleDayOff(activeDay.date_key, !activeDay.day_off)
                  }
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-[12px] font-bold transition-colors disabled:opacity-60 ${
                    activeDay.day_off
                      ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <span>{tr("Day Off", "Hari Libur")}</span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      activeDay.day_off
                        ? "bg-[var(--accent-primary)]"
                        : "bg-[var(--border-strong)]/40"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                        activeDay.day_off ? "translate-x-[18px]" : "translate-x-[3px]"
                      }`}
                    />
                  </span>
                </button>
              </div>
            )}

            {/* Day Off Informative Banner */}
            {activeDay?.day_off && (
              <div
                data-testid="tech-schedule-day-off-banner"
                className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-3 text-left"
              >
                <div className="flex items-start gap-2.5">
                  <CalendarOff
                    size={16}
                    strokeWidth={1.9}
                    className="mt-0.5 shrink-0 text-[var(--accent-primary)]"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-[12px] font-bold leading-snug text-[var(--text-primary)]">
                      {tr(
                        "Day Off active — open slots are closed for new bookings",
                        "Hari Libur aktif — jadwal kosong ditutup untuk pesanan baru"
                      )}
                    </p>
                    {activeDayBookedCount > 0 && (
                      <p
                        data-testid="tech-schedule-booked-protected-note"
                        className="flex items-start gap-1.5 text-[11.5px] font-medium leading-snug text-[var(--text-secondary)]"
                      >
                        <ShieldCheck
                          size={14}
                          strokeWidth={1.9}
                          className="mt-0.5 shrink-0 text-[var(--success-fg)]"
                        />
                        <span>
                          {tr(
                            "Confirmed bookings on this date stay active and are never cancelled.",
                            "Pesanan masuk di tanggal ini tetap berjalan seperti biasa dan tidak ikut dibatalkan."
                          )}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {!realMode && !activeDay?.day_off && (
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                {tr(
                  "Tap any slot to close or open it for bookings.",
                  "Ketuk tombol di samping jam untuk menutup atau membuka jadwal."
                )}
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
                        ? tr(
                            `${activeDay.label} is marked as Day Off`,
                            `${localizeScheduleDay(locale, activeDay)} sedang Hari Libur`
                          )
                        : tr(
                            `No slots open for ${activeDay.label}`,
                            `Belum ada jadwal terbuka untuk ${localizeScheduleDay(locale, activeDay)}`
                          )}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                      {activeDay.day_off
                        ? tr(
                            "Turn off the Day Off switch above to reopen booking slots for this date.",
                            "Matikan tombol Hari Libur di atas untuk membuka kembali jadwal di tanggal ini."
                          )
                        : tr(
                            "Use Add slot below to open a 2-hour window for this day.",
                            "Ketuk Tambah jadwal di bawah untuk membuka jam kerja 2 jam di hari ini."
                          )}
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
                    const isDayOffMuted = activeDay.day_off && !isBooked;
                    const busy = savingSlotId === slot.id;

                    return (
                      <div
                        key={slot.id}
                        data-testid={`schedule-slot-row-${slot.id}`}
                        data-slot-booked={isBooked ? "true" : "false"}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-opacity ${
                          isBooked
                            ? "border-[var(--success-border)] bg-[var(--bg-card)]"
                            : isDayOffMuted
                              ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)] opacity-55"
                              : "border-[var(--border-subtle)] bg-[var(--bg-card)]"
                        } ${!isBooked && isPassedReadOnly ? "opacity-55" : ""}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Clock
                              size={14}
                              strokeWidth={1.75}
                              className={
                                isBooked
                                  ? "shrink-0 text-[var(--success-fg)]"
                                  : isDayOffMuted
                                    ? "shrink-0 text-[var(--text-secondary)]"
                                    : "shrink-0 text-[var(--accent-primary)]"
                              }
                            />
                            <span className="truncate font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                              {slot.label}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                            {isBooked
                              ? activeDay.day_off
                                ? tr(
                                    "Booked — stays active during Day Off",
                                    "Pesanan masuk tetap berjalan saat Hari Libur"
                                  )
                                : tr("Customer booked", "Sudah dipesan pelanggan")
                              : isDayOffMuted
                                ? tr(
                                    "Closed (Day Off)",
                                    "Tutup (Hari Libur)"
                                  )
                                : isPassedReadOnly
                                  ? tr("Time passed", "Sudah lewat")
                                  : effectiveLocked
                                    ? tr("Blocked for offline work", "Tutup — jadwal di luar aplikasi")
                                    : tr("Available to book", "Bisa dipesan")}
                          </div>
                        </div>

                        {isBooked ? (
                          <span
                            data-testid={`schedule-slot-booked-badge-${slot.id}`}
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 text-[11.5px] font-bold text-[var(--success-fg)]"
                          >
                            <Lock size={12} strokeWidth={2} />
                            <span>{tr("Booked", "Terpesan")}</span>
                          </span>
                        ) : isDayOffMuted ? (
                          <button
                            type="button"
                            data-testid={`schedule-slot-toggle-${slot.id}`}
                            disabled
                            className="inline-flex h-8 shrink-0 cursor-not-allowed items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-[11.5px] font-bold text-[var(--text-secondary)]"
                          >
                            {tr("Closed", "Tutup")}
                          </button>
                        ) : isPassedReadOnly ? (
                          <span className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11.5px] font-bold text-[var(--text-secondary)]">
                            {tr("Passed", "Lewat")}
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
                              ? t("common.saving")
                              : effectiveLocked
                                ? tr("Blocked", "Tutup")
                                : tr("Open", "Buka")}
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
                      data-testid="tech-schedule-add-slot-btn"
                      disabled={savingDay || activeDay.day_off}
                      onClick={() => setAddSlotOpen((v) => !v)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Plus size={14} strokeWidth={2} />
                      <span>{tr("Add Slot", "Tambah Jadwal")}</span>
                    </button>

                    {addSlotOpen && !activeDay.day_off && (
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
