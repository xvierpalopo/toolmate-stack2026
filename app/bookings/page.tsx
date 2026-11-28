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
import { NotificationBell } from "@/components/NotificationCenter";
import { formatCountdown, useDemoApp } from "@/components/DemoAppProvider";

export default function BookingsTrackingPage() {
  const router = useRouter();
  const {
    selectedTechName,
    technicianProfile,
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

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/home"
          aria-label="Back to home"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[24px]">
            Live Order Tracking
          </h1>
          <p className="text-[12px] text-[#7A6A65]">#TM-2026-084</p>
        </div>
        <div className="@3xl:hidden">
          <NotificationBell />
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-3 @3xl:col-span-6">
          <section className="rounded-[24px] bg-cocoa-glow p-4 shadow-card @3xl:p-5">
            <p className="font-display text-[15px] font-bold text-white">
              {bookingStage === "fallback_rebook"
                ? "15-Minute Window Expired"
                : `Waiting for ${selectedTechName}`}
            </p>

            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-display text-[44px] font-extrabold leading-none tracking-tight text-[#FFD5CF]">
                {formatCountdown(safeSeconds)}
              </span>
              <span className="text-[12.5px] font-medium text-[#D9CDC9]">
                min left to respond
              </span>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-[#E63E32] transition-all duration-500"
              />
            </div>

            <p className="mt-2.5 text-[12px] text-[#D9CDC9]">
              Auto-rebooks if no response in 15 mins
            </p>

            {bookingStage === "fallback_rebook" && (
              <Link
                href="/bookings/fallback"
                className="mt-3 inline-flex h-10 items-center justify-center rounded-[12px] bg-[#E63E32] px-4 font-display text-[13px] font-bold text-white shadow-cta"
              >
                Choose Another Technician →
              </Link>
            )}
          </section>

          <section className="flex items-center gap-3 rounded-[16px] border border-[#EFE3DE] bg-white p-3.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FFF1EE] text-[#E63E32]">
              <Lock size={15} strokeWidth={1.75} className="shrink-0" />
            </span>
            <p className="text-[12px] leading-snug text-[#302421]">
              Exact address stays hidden until {selectedTechName} accepts.
            </p>
          </section>

          <button
            type="button"
            onClick={() => {
              setRefundedNotice(true);
              setBookingStage("idle");
            }}
            className="flex h-12 w-full items-center justify-center rounded-[14px] border border-[#302421] bg-white font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FFF1EC]"
          >
            Cancel &amp; Refund
          </button>

          {refundedNotice && (
            <div className="rounded-[12px] border border-[#16A34A] bg-[#F0FDF4] px-3 py-2 text-[12px] font-semibold text-[#15803D]">
              Booking cancelled. Rp 35,000 refunded to your QRIS wallet.
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-3 @3xl:col-span-6">
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <h2 className="font-display text-[15px] font-bold text-[#302421]">
              Order Progress
            </h2>

            <div className="mt-3.5 space-y-0">
              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#16A34A] text-white">
                    <Check size={13} strokeWidth={1.65} className="shrink-0" />
                  </span>
                  <span className="h-6 w-0.5 bg-[#16A34A]" />
                </div>
                <div className="pb-3">
                  <div className="text-[13px] font-bold text-[#302421]">
                    Inspection Fee Paid (Rp 35,000)
                  </div>
                  <div className="text-[11.5px] font-medium text-[#16A34A]">
                    Paid via QRIS • 10:58
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="relative flex h-6 w-6 items-center justify-center">
                    <span className="absolute inset-0 rounded-full bg-[#E63E32]/40 animate-step-pulse" />
                    <span className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#FFD5CF] bg-[#E63E32] text-white">
                      <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                    </span>
                  </span>
                  <span className="h-6 w-0.5 bg-[#E5D6CF]" />
                </div>
                <div className="pb-3">
                  <div className="text-[13px] font-bold text-[#E63E32]">
                    Sending Job Brief to {selectedTechName}
                  </div>
                  <div className="text-[11.5px] text-[#7A6A65]">
                    In progress • Brief + photo delivered
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D6CCC8] bg-white text-[11px] font-bold text-[#A8988F]">
                    3
                  </span>
                  <span className="h-5 w-0.5 bg-[#E5D6CF]" />
                </div>
                <div className="pb-2.5">
                  <div className="text-[13px] font-semibold text-[#A8988F]">
                    On-Site Inspection &amp; Itemized Quote
                  </div>
                  <div className="text-[11.5px] text-[#B5A8A3]">Pending</div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D6CCC8] bg-white text-[11px] font-bold text-[#A8988F]">
                    4
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#A8988F]">
                    Repair &amp; Completion
                  </div>
                  <div className="text-[11.5px] text-[#B5A8A3]">Pending</div>
                </div>
              </div>
            </div>
          </section>

          <div className="rounded-[14px] border border-[#EFE3DE] bg-white p-3 shadow-card">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#7A6A65]">
              <span>Demo Flow Shortcuts</span>
              <button
                type="button"
                onClick={() => {
                  setActiveRole("technician");
                  router.push("/tech/jobs");
                }}
                className="inline-flex items-center gap-1 font-bold text-[#E63E32]"
              >
                <ArrowLeftRight
                  size={11}
                  strokeWidth={1.65}
                  className="shrink-0"
                />
                Act as {technicianProfile.fullName}
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
              <Link
                href="/bookings/quote"
                className="rounded-[9px] bg-[#FFF1EC] py-1.5 text-center text-[#E63E32]"
              >
                Quote (08B)
              </Link>
              <Link
                href="/bookings/fallback"
                className="rounded-[9px] bg-[#FFF1EC] py-1.5 text-center text-[#E63E32]"
              >
                Rebook (08C)
              </Link>
              <Link
                href="/bookings/complete"
                className="rounded-[9px] bg-[#F0FDF4] py-1.5 text-center text-[#15803D]"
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
