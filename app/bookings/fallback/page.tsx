"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ShieldCheck,
  Star,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { SonarRebookButton } from "@/components/SonarRebookButton";
import { useDemoApp } from "@/components/DemoAppProvider";

export default function BookingFallbackPage() {
  const router = useRouter();
  const { rebookWithTechnician, setBookingStage } = useDemoApp();
  const [refunded, setRefunded] = useState(false);

  function handleRebookAndi() {
    rebookWithTechnician({
      id: "22222222-2222-4222-8222-222222222202",
      name: "Mas Andi",
      initials: "MA",
      rating: 4.8,
      distanceKm: 2.4,
      slotLabel: "11:00 – 13:00",
    });
    router.push("/bookings");
  }

  function handleSelectReza() {
    rebookWithTechnician({
      id: "tech-ac-reza",
      name: "Bang Reza",
      initials: "BR",
      rating: 4.8,
      distanceKm: 3.1,
      slotLabel: "13:00 – 15:00",
    });
    router.push("/bookings");
  }

  function handleRefund() {
    setBookingStage("idle");
    setRefunded(true);
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-10 pb-8 @3xl:px-6 @3xl:pt-8">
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

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left: Handy Reassurance */}
        <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left @3xl:col-span-5">
          <div className="flex items-start gap-3">
            <HandyMascot pose="talking" size={60} className="shrink-0" />
            <div>
              <div className="font-display text-[15px] font-extrabold text-[#302421]">
                Your Rp 35,000 is still safe
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[#6B625E]">
                Pak Budi did not confirm in time. Tap below to transfer your
                escrow booking to a nearby verified specialist immediately—or
                cancel for a full refund.
              </p>
            </div>
          </div>

          {refunded && (
            <div className="mt-3.5 rounded-xl border border-[#15803D] bg-[#F0FDF4] p-3 text-left">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#15803D]">
                <CheckCircle2 size={15} strokeWidth={1.75} />
                <span>Rp 35,000 Refund Processed</span>
              </div>
              <Link
                href="/home"
                className="mt-2 inline-flex h-9 items-center justify-center rounded-[10px] border border-[#15803D] bg-white px-3 text-[12px] font-bold text-[#15803D]"
              >
                Return to Home
              </Link>
            </div>
          )}
        </section>

        {/* Right: Backup Technicians */}
        <div className="space-y-3 @3xl:col-span-7">
          {/* Recommended: Mas Andi */}
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[14px] font-bold text-white">
                  MA
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-[15px] font-extrabold text-[#302421]">
                      Mas Andi
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#15803D] bg-[#F0FDF4] px-1.5 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                      <BadgeCheck size={11} strokeWidth={1.75} />
                      <span>KTP Verified</span>
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#6B625E]">
                    <Star
                      size={12}
                      strokeWidth={1.75}
                      className="fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span className="font-semibold text-[#302421]">4.8</span>
                    <span>· 2.4 km · Slot 11:00 – 13:00</span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2 py-0.5 text-[11px] font-bold text-[#302421]">
                Recommended
              </span>
            </div>

            <div className="mt-3.5">
              <SonarRebookButton
                label="1-Tap Rebook Mas Andi"
                onClick={handleRebookAndi}
              />
            </div>
          </section>

          {/* Alternative: Bang Reza */}
          <section className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[13px] font-bold text-white">
                BR
              </span>
              <div className="min-w-0">
                <div className="font-display text-[14px] font-extrabold text-[#302421]">
                  Bang Reza
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#6B625E]">
                  <Star
                    size={12}
                    strokeWidth={1.75}
                    className="fill-[#F59E0B] text-[#F59E0B]"
                  />
                  <span className="font-semibold text-[#302421]">4.8</span>
                  <span className="truncate">
                    · 3.1 km · 13:00 – 15:00
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSelectReza}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white px-3.5 text-[12.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Select
            </button>
          </section>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={handleRefund}
              className="text-[12.5px] font-bold text-[#B91C1C] underline-offset-2 hover:underline"
            >
              Cancel &amp; Get Full Refund
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
