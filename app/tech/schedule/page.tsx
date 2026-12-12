"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  Clock,
  X,
} from "lucide-react";
import { useDemoApp, type ScheduleBlock } from "@/components/DemoAppProvider";
import { TechPendingVerificationGate } from "@/components/TechPendingVerificationGate";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { isTechnicianPendingVerification } from "@/lib/auth";
import { FALLBACK_TECHNICIANS } from "@/lib/demoFallback";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";

type DayKey = "today" | "tomorrow" | "sat" | "sun";

const DAY_TABS: { key: DayKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "tomorrow", label: "Tomorrow" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
];

const UPCOMING_DEFAULT: Record<Exclude<DayKey, "today">, ScheduleBlock[]> = {
  tomorrow: [
    { id: "tm-09", timeRange: "09:00 – 11:00", status: "available" },
    { id: "tm-11", timeRange: "11:00 – 13:00", status: "available" },
    { id: "tm-13", timeRange: "13:30 – 15:30", status: "blocked", bookingLabel: "Blocked (Offline Job)" },
    { id: "tm-15", timeRange: "15:30 – 17:30", status: "available" },
  ],
  sat: [
    { id: "sat-09", timeRange: "09:00 – 11:00", status: "available" },
    { id: "sat-11", timeRange: "11:00 – 13:00", status: "available" },
    { id: "sat-13", timeRange: "13:30 – 15:30", status: "available" },
    { id: "sat-15", timeRange: "15:30 – 17:30", status: "available" },
  ],
  sun: [
    { id: "sun-09", timeRange: "09:00 – 11:00", status: "blocked", bookingLabel: "Blocked (Offline Job)" },
    { id: "sun-11", timeRange: "11:00 – 13:00", status: "available" },
    { id: "sun-13", timeRange: "13:30 – 15:30", status: "available" },
    { id: "sun-15", timeRange: "15:30 – 17:30", status: "blocked", bookingLabel: "Blocked (Offline Job)" },
  ],
};

const HOUR_PRESETS = [
  "Mon–Sat · 08:00 – 18:00",
  "Daily · 08:00 – 18:00",
  "Mon–Fri · 09:00 – 17:00",
];

export default function TechSchedulePage() {
  const {
    authUser,
    selectedTechId,
    liveTechnicians,
    techSchedule,
    weeklyHours,
    refreshTechnicians,
    toggleScheduleSlot,
    setWeeklyHours,
  } = useDemoApp();

  const [day, setDay] = useState<DayKey>("today");
  const [otherDays, setOtherDays] = useState(UPCOMING_DEFAULT);
  const [hoursModalOpen, setHoursModalOpen] = useState(false);
  const [draftHours, setDraftHours] = useState(weeklyHours);
  const [savingSlotId, setSavingSlotId] = useState<string | null>(null);
  const [optimisticSlotLocks, setOptimisticSlotLocks] = useState<
    Record<string, boolean>
  >({});
  const [savingHours, setSavingHours] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useBodyScrollLock(hoursModalOpen);

  const isPendingVerification = isTechnicianPendingVerification(authUser);

  useEffect(() => {
    if (isPendingVerification) return;
    void refreshTechnicians("all", undefined, { scope: "all" });
  }, [isPendingVerification, refreshTechnicians]);

  if (isPendingVerification) {
    return <TechPendingVerificationGate />;
  }

  const isRealTechnician = authUser?.role === "technician";
  const ownTechId = isRealTechnician
    ? authUser.technicianId || null
    : selectedTechId || FALLBACK_TECHNICIANS[0].id;

  const activeTechRecord = isRealTechnician
    ? liveTechnicians.find(
        (t) =>
          (ownTechId && t.id === ownTechId) ||
          (authUser?.id && t.user_id === authUser.id)
      ) || null
    : liveTechnicians.find((t) => t.id === selectedTechId) ||
      liveTechnicians.find((t) => t.id === FALLBACK_TECHNICIANS[0].id) ||
      null;

  const liveTodayBlocks: ScheduleBlock[] = activeTechRecord
    ? activeTechRecord.slots.map((s) => {
        const effectiveLocked =
          typeof optimisticSlotLocks[s.id] === "boolean"
            ? optimisticSlotLocks[s.id]
            : s.is_locked;
        return {
          id: s.id,
          timeRange: s.label,
          status: s.has_active_booking
            ? "booked"
            : effectiveLocked
              ? "blocked"
              : "available",
          bookingLabel: s.has_active_booking
            ? "Booked • Active Order"
            : effectiveLocked
              ? "Blocked (Offline Job)"
              : undefined,
        };
      })
    : isRealTechnician
      ? []
      : techSchedule.map((b) => {
          const override = optimisticSlotLocks[b.id];
          if (typeof override !== "boolean" || b.status === "booked") return b;
          return {
            ...b,
            status: override ? "blocked" : "available",
            bookingLabel: override ? "Blocked (Offline Job)" : undefined,
          };
        });

  const visibleBlocks = day === "today" ? liveTodayBlocks : otherDays[day];

  async function handleBlockToggle(block: ScheduleBlock) {
    setErrorMsg(null);
    if (day === "today") {
      if (savingSlotId) return;
      setSavingSlotId(block.id);
      const nextLocked = block.status !== "blocked";
      const res = await toggleScheduleSlot(
        block.id,
        nextLocked,
        activeTechRecord?.id
      );
      setSavingSlotId(null);
      if (!res.ok) {
        setErrorMsg(res.error || "Unable to modify this schedule slot.");
        return;
      }
      const returnedSlot = (
        res.data as { slot?: { is_locked?: boolean } | null } | undefined
      )?.slot;
      const confirmedLocked =
        typeof returnedSlot?.is_locked === "boolean"
          ? returnedSlot.is_locked
          : nextLocked;
      setOptimisticSlotLocks((prev) => ({
        ...prev,
        [block.id]: confirmedLocked,
      }));
      return;
    }

    setOtherDays((prev) => ({
      ...prev,
      [day]: prev[day].map((blk) => {
        if (blk.id !== block.id || blk.status === "booked") return blk;
        const nextStatus = blk.status === "available" ? "blocked" : "available";
        return {
          ...blk,
          status: nextStatus,
          bookingLabel:
            nextStatus === "blocked" ? "Blocked (Offline Job)" : undefined,
        };
      }),
    }));
  }

  async function handleSaveHours(e: React.FormEvent) {
    e.preventDefault();
    if (!draftHours.trim() || savingHours) return;
    setSavingHours(true);
    setErrorMsg(null);
    const res = await setWeeklyHours(draftHours.trim(), activeTechRecord?.id);
    setSavingHours(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to save working hours.");
      return;
    }
    setHoursModalOpen(false);
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28">
      {/* Top Row (leaves right clearance for Demo pill) */}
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
          <span>30-min travel buffer active</span>
        </span>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
        Schedule &amp; Offline Blocks
      </h1>

      {/* Centered Day Tabs */}
      <div className="mt-3 grid grid-cols-4 gap-2">
        {DAY_TABS.map((t) => {
          const active = day === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setDay(t.key);
                setErrorMsg(null);
              }}
              className={`flex h-10 items-center justify-center rounded-xl border text-center text-[12.5px] font-bold transition-colors ${
                active
                  ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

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

      <div className="mt-4 grid grid-cols-1 gap-4">
        {/* Time Blocks List */}
        <section className="space-y-2.5">
          {visibleBlocks.length === 0 && day === "today" ? (
            <div
              data-testid="tech-schedule-empty"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  <CalendarDays size={18} strokeWidth={1.85} />
                </span>
                <div>
                  <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                    No live slots published for today yet
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                    Your account is verified. Once your daily booking slots are generated,
                    you can block or open individual 2-hour windows here.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            visibleBlocks.map((block) => {
            const isBooked = block.status === "booked";
            const isBlocked = block.status === "blocked";
            const busy = savingSlotId === block.id;
            return (
              <div
                key={block.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Clock size={14} strokeWidth={1.75} className="text-[var(--accent-primary)]" />
                    <span className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                      {block.timeRange}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    {isBooked
                      ? block.bookingLabel || "Booked via ToolMate"
                      : isBlocked
                        ? block.bookingLabel || "Blocked (Offline Job)"
                        : "Open for homeowner bookings"}
                  </div>
                </div>

                {isBooked ? (
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-9 shrink-0 items-center rounded-[10px] border border-[var(--success-border)] bg-[var(--success-bg)] px-3 text-[12px] font-bold text-[var(--success-fg)]">
                      Booked
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBlockToggle(block)}
                      title="Active booking guard prevents locking this slot"
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    >
                      {busy ? "..." : "Block"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid={`schedule-slot-toggle-${block.id}`}
                    disabled={busy}
                    onClick={() => handleBlockToggle(block)}
                    className={`inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] border px-3 text-[12px] font-bold transition-colors disabled:opacity-60 ${
                      isBlocked
                        ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {busy
                      ? "Saving..."
                      : isBlocked
                        ? "Unblock"
                        : "1-Tap Block"}
                  </button>
                )}
              </div>
            );
          })
          )}
        </section>

        {/* Weekly Working Hours */}
        <section className="h-fit rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                Weekly Working Hours
              </h2>
              <p className="mt-1 text-[13px] font-semibold text-[var(--text-primary)]">
                {activeTechRecord?.weekly_hours || weeklyHours}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                ToolMate automatically leaves a 30-minute travel buffer between
                confirmed jobs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraftHours(activeTechRecord?.weekly_hours || weeklyHours);
                setHoursModalOpen(true);
              }}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Edit
            </button>
          </div>
        </section>
      </div>

      {/* Edit Weekly Hours Modal — Locked Vertical Flex Scroll */}
      {hoursModalOpen && (
        <div
          className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] flex w-full max-w-[var(--tm-shell-w)] touch-none overscroll-contain items-end justify-center bg-[#302421]/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHoursModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveHours}
            className="animate-sheet-up relative z-[70] flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[20px] border-t border-x border-[var(--border-subtle)] bg-[var(--bg-card)]"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-divider)] px-5 pt-4 pb-3">
              <div className="font-display text-[16px] font-extrabold text-[var(--text-primary)]">
                Edit Working Hours
              </div>
              <button
                type="button"
                aria-label="Close working hours modal"
                onClick={() => setHoursModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 text-left">
              <div>
                <label
                  htmlFor="weekly-hours-input"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  Regular Schedule Label
                </label>
                <input
                  id="weekly-hours-input"
                  type="text"
                  required
                  value={draftHours}
                  onChange={(e) => setDraftHours(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11.5px] font-bold text-[var(--text-secondary)]">
                  Quick Presets
                </div>
                {HOUR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDraftHours(preset)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-semibold transition-colors ${
                      draftHours === preset
                        ? "border-[var(--accent-primary)] bg-[var(--danger-bg)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span>{preset}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="shrink-0 border-t border-[var(--border-divider)] bg-[var(--bg-card)] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {savingHours ? (
                <ToolParadeLoader size="sm" label="Saving working hours..." />
              ) : (
                <button
                  type="submit"
                  disabled={savingHours}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white disabled:opacity-60"
                >
                  Save Hours
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
