"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  ChevronLeft,
  ShieldCheck,
  Star,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { SonarRebookButton } from "@/components/SonarRebookButton";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  FALLBACK_TECHNICIANS,
  type TechnicianDirectoryItem,
} from "@/lib/demoFallback";

export default function BookingFallbackPage() {
  const router = useRouter();
  const {
    selectedTechId,
    selectedTechName,
    triageResult,
    liveTechnicians,
    refreshTechnicians,
    refreshBookings,
    rebookWithTechnician,
  } = useDemoApp();

  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void refreshBookings("homeowner");
    void refreshTechnicians(triageResult.trade_category || "all");
  }, [refreshBookings, refreshTechnicians, triageResult.trade_category]);

  const candidates = useMemo<
    Array<{
      tech: TechnicianDirectoryItem;
      slotId: string;
      slotLabel: string;
    }>
  >(() => {
    const source: TechnicianDirectoryItem[] =
      liveTechnicians.length > 0 ? liveTechnicians : FALLBACK_TECHNICIANS;
    const sameCategory = source.filter(
      (t) =>
        t.trade_category === triageResult.trade_category &&
        t.id !== selectedTechId
    );
    const others = sameCategory.length > 0
      ? sameCategory
      : source.filter((t) => t.id !== selectedTechId);

    return others
      .map((tech) => {
        const freeSlot = tech.slots.find(
          (s) => !s.is_locked && !s.has_active_booking && s.is_available !== false
        );
        if (!freeSlot) return null;
        return {
          tech,
          slotId: freeSlot.id,
          slotLabel: freeSlot.label,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 2);
  }, [liveTechnicians, selectedTechId, triageResult.trade_category]);

  const primaryCandidate = candidates[0] || {
    tech: FALLBACK_TECHNICIANS[1],
    slotId: "33333333-3333-4333-8333-333333333303",
    slotLabel: "11:00 – 13:00",
  };
  const secondaryCandidate = candidates[1] || null;

  async function handleRebook(candidate: {
    tech: TechnicianDirectoryItem;
    slotId: string;
    slotLabel: string;
  }) {
    if (submittingId) return;
    setSubmittingId(candidate.tech.id);
    setErrorMsg(null);
    const res = await rebookWithTechnician({
      id: candidate.tech.id,
      name: candidate.tech.name,
      initials: candidate.tech.initials,
      rating: candidate.tech.rating,
      distanceKm: candidate.tech.distance_km,
      slotId: candidate.slotId,
      slotLabel: candidate.slotLabel,
    });
    setSubmittingId(null);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to transfer booking to selected technician.");
      return;
    }
    router.push("/bookings");
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8">
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/bookings"
          aria-label="Back to bookings"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-2.5 text-[11.5px] font-bold text-[#15803D]">
          <ShieldCheck size={13} strokeWidth={1.75} />
          <span>Fee Protected</span>
        </span>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[#302421]">
        Switch Technician (No Extra Fee)
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Handy Reassurance */}
        <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
          <div className="flex items-start gap-3">
            <HandyMascot pose="talking" size={60} className="shrink-0" />
            <div>
              <div className="font-display text-[15px] font-extrabold text-[#302421]">
                Your Rp 35,000 is still safe
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[#6B625E]">
                {selectedTechName} did not confirm in time or declined. Tap
                1-Tap Rebook to transfer your protected booking to a verified
                Depok specialist at zero extra charge.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-[12px] font-semibold text-[#991B1B]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </section>

        {/* Backup Technicians from Live Supabase Directory */}
        <div className="space-y-3">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[14px] font-bold text-white">
                  {primaryCandidate.tech.initials}
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-display text-[15px] font-extrabold text-[#302421]">
                      {primaryCandidate.tech.name}
                    </span>
                    <span
                      title="KTP & skill verified"
                      className="inline-flex shrink-0 items-center"
                    >
                      <BadgeCheck
                        aria-label="KTP & skill verified"
                        strokeWidth={2}
                        className="h-4 w-4 shrink-0 text-[#15803D]"
                      />
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#6B625E]">
                    <Star
                      size={12}
                      strokeWidth={1.75}
                      className="fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span className="font-semibold text-[#302421]">
                      {primaryCandidate.tech.rating.toFixed(1)}
                    </span>
                    <span>
                      · {primaryCandidate.tech.distance_km.toFixed(1)} km · Slot{" "}
                      {primaryCandidate.slotLabel}
                    </span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2 py-0.5 text-[11px] font-bold text-[#302421]">
                Recommended
              </span>
            </div>

            <div className="mt-3.5">
              <SonarRebookButton
                disabled={submittingId !== null}
                label={
                  submittingId === primaryCandidate.tech.id
                    ? "Rebooking..."
                    : `1-Tap Rebook ${primaryCandidate.tech.name}`
                }
                onClick={() => handleRebook(primaryCandidate)}
              />
            </div>
          </section>

          {secondaryCandidate && (
            <section className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[13px] font-bold text-white">
                  {secondaryCandidate.tech.initials}
                </span>
                <div className="min-w-0">
                  <div className="font-display text-[14px] font-extrabold text-[#302421]">
                    {secondaryCandidate.tech.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#6B625E]">
                    <Star
                      size={12}
                      strokeWidth={1.75}
                      className="fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span className="font-semibold text-[#302421]">
                      {secondaryCandidate.tech.rating.toFixed(1)}
                    </span>
                    <span className="truncate">
                      · {secondaryCandidate.tech.distance_km.toFixed(1)} km ·{" "}
                      {secondaryCandidate.slotLabel}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={submittingId !== null}
                onClick={() => handleRebook(secondaryCandidate)}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white px-3.5 text-[12.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
              >
                {submittingId === secondaryCandidate.tech.id
                  ? "Switching..."
                  : "Select"}
              </button>
            </section>
          )}

          <div className="pt-1 text-center">
            <Link
              href="/technicians"
              className="text-[12.5px] font-bold text-[#E63E32] underline-offset-2 hover:underline"
            >
              Browse All Verified Depok Technicians
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
