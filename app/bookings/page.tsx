"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  Clock,
  Lock,
} from "lucide-react";
import { DepokMap } from "@/components/DepokMap";
import { NotificationBell } from "@/components/NotificationCenter";
import { FALLBACK_TECHNICIANS } from "@/lib/demoFallback";
import { formatCountdown, useDemoApp } from "@/components/DemoAppProvider";

export default function BookingsTrackingPage() {
  const router = useRouter();
  const {
    selectedTechId,
    selectedTechName,
    technicianProfile,
    homeownerProfile,
    userLocation,
    countdownSeconds,
    bookingStage,
    setBookingStage,
    setActiveRole,
  } = useDemoApp();
  const [refundedNotice, setRefundedNotice] = useState(false);

  const safeSeconds = Math.max(0, countdownSeconds);
  const progressPct = Math.max(
    4,
    Math.min(100, Math.round((safeSeconds / 900) * 100))
  );

  const mapTechs = FALLBACK_TECHNICIANS.slice(0, 3).map((t) =>
    t.id === FALLBACK_TECHNICIANS[0].id
      ? { ...t, name: technicianProfile.fullName }
      : t
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-10 pb-4 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/home"
          aria-label="Back to home"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0 flex-1 text-left">
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[22px]">
            Live Order Tracking
          </h1>
          <p className="text-[12px] text-[#6B625E]">#TM-2026-084</p>
        </div>
        <div className="@3xl:hidden">
          <NotificationBell />
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Real Depok Map + Privacy Notice + Solid Timer Card */}
        <div className="space-y-3 @3xl:col-span-6">
          <DepokMap
            compact
            technicians={mapTechs}
            selectedTechId={selectedTechId}
            userAreaLabel={`You · ${homeownerProfile.fullName}`}
          />

          <section className="flex items-center gap-2.5 rounded-xl border border-[#E6E1DE] bg-white px-3.5 py-2.5 text-left">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
              <Lock size={14} strokeWidth={1.65} className="shrink-0" />
            </span>
            <p className="text-[12px] text-[#302421]">
              Address hidden until {selectedTechName} accepts ·{" "}
              <span className="text-[#6B625E]">{userLocation.area}</span>
            </p>
          </section>

          <section className="rounded-xl bg-[#302421] p-4 text-left">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-[15px] font-bold text-white">
                  {bookingStage === "fallback_rebook"
                    ? "15-Minute Window Expired"
                    : `Waiting for ${selectedTechName}`}
                </p>
                <p className="mt-0.5 text-[12px] text-[#D6CFCB]">
                  Auto-rebooks after 15 mins
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-display text-[28px] font-extrabold leading-none tracking-tight text-white">
                  {formatCountdown(safeSeconds)}
                </div>
                <div className="mt-1 text-[11px] font-medium text-[#D6CFCB]">
                  min left
                </div>
              </div>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-[#E63E32] transition-all duration-500"
              />
            </div>

            {bookingStage === "fallback_rebook" && (
              <Link
                href="/bookings/fallback"
                className="mt-3 inline-flex h-10 items-center justify-center rounded-[10px] bg-[#E63E32] px-4 text-center font-display text-[13px] font-bold text-white"
              >
                Choose Another Technician →
              </Link>
            )}
          </section>

          <button
            type="button"
            onClick={() => {
              setRefundedNotice(true);
              setBookingStage("idle");
            }}
            className="flex h-12 w-full items-center justify-center rounded-xl border border-[#302421] bg-white text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Cancel &amp; Refund
          </button>

          {refundedNotice && (
            <div className="rounded-xl border border-[#15803D] bg-[#F0FDF4] px-3 py-2 text-left text-[12px] font-semibold text-[#15803D]">
              Booking cancelled. Rp 35,000 refunded cleanly.
            </div>
          )}
        </div>

        {/* Right Column: Vertical Timeline + Demo Shortcuts */}
        <div className="space-y-3 @3xl:col-span-6">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <h2 className="font-display text-[15px] font-bold text-[#302421]">
              Order Progress
            </h2>

            <div className="mt-3.5 space-y-0">
              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#15803D] text-white">
                    <Check size={13} strokeWidth={1.65} className="shrink-0" />
                  </span>
                  <span className="h-6 w-0.5 bg-[#15803D]" />
                </div>
                <div className="pb-3">
                  <div className="text-[13px] font-bold text-[#302421]">
                    Inspection fee paid (Rp 35,000)
                  </div>
                  <div className="text-[11.5px] font-medium text-[#15803D]">
                    Protected in Escrow · 10:58
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E63E32] text-white">
                    <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                  </span>
                  <span className="h-6 w-0.5 bg-[#E6E1DE]" />
                </div>
                <div className="pb-3">
                  <div className="text-[13px] font-bold text-[#E63E32]">
                    Sending job brief to {selectedTechName}
                  </div>
                  <div className="text-[11.5px] text-[#6B625E]">
                    In progress · brief + photo delivered
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E6E1DE] bg-white text-[11px] font-bold text-[#9C928E]">
                    3
                  </span>
                  <span className="h-5 w-0.5 bg-[#E6E1DE]" />
                </div>
                <div className="pb-2.5">
                  <div className="text-[13px] font-semibold text-[#9C928E]">
                    On-site inspection &amp; itemized quote
                  </div>
                  <div className="text-[11.5px] text-[#9C928E]">Pending</div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E6E1DE] bg-white text-[11px] font-bold text-[#9C928E]">
                    4
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#9C928E]">
                    Repair &amp; completion
                  </div>
                  <div className="text-[11.5px] text-[#9C928E]">Pending</div>
                </div>
              </div>
            </div>
          </section>

          <div className="rounded-xl border border-[#E6E1DE] bg-white p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B625E]">
              <span>Demo Flow Shortcuts</span>
              <button
                type="button"
                onClick={() => {
                  setActiveRole("technician");
                  router.push("/tech/jobs");
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 font-bold text-[#E63E32] hover:bg-[#FAF8F7]"
              >
                <ArrowLeftRight
                  size={11}
                  strokeWidth={1.65}
                  className="shrink-0"
                />
                Act as {technicianProfile.fullName}
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold">
              <Link
                href="/bookings/quote"
                className="flex h-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:bg-[#FAF8F7]"
              >
                Quote (08B)
              </Link>
              <Link
                href="/bookings/fallback"
                className="flex h-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:bg-[#FAF8F7]"
              >
                Rebook (08C)
              </Link>
              <Link
                href="/bookings/complete"
                className="flex h-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-[#F0FDF4] text-[#15803D] hover:opacity-90"
              >
                Done (09)
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
