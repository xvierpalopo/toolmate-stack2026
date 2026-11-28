"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronLeft, Star } from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { SonarRebookButton } from "@/components/SonarRebookButton";
import { useDemoApp } from "@/components/DemoAppProvider";

export default function FallbackRebookPage() {
  const router = useRouter();
  const { rebookWithTechnician, technicianProfile } = useDemoApp();
  const [submitting, setSubmitting] = useState(false);

  function handleRebookAndi() {
    if (submitting) return;
    setSubmitting(true);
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
    if (submitting) return;
    setSubmitting(true);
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

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/bookings"
          aria-label="Back to tracking"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[20px] font-extrabold text-[#302421] @3xl:text-[24px]">
          Choose Another Technician
        </h1>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Warm Reassurance Banner */}
        <div className="space-y-3 @3xl:col-span-5">
          <section className="flex items-center gap-2 rounded-[18px] border border-[#F6CFC7] bg-[#FFF1EC] p-3.5 @3xl:flex-col @3xl:items-start @3xl:p-5">
            <HandyMascot pose="talking" size={84} />
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-[15px] font-bold leading-snug text-[#302421] @3xl:text-[17px]">
                {technicianProfile.fullName} couldn&apos;t take this slot
              </h2>
              <p className="mt-1 text-[12.5px] leading-snug text-[#5B3A33]">
                Your Rp 35,000 fee &amp; AC details carry over automatically.
              </p>
            </div>
          </section>

          <Link
            href="/home"
            className="hidden @3xl:block text-center text-[13px] font-bold text-[#E63E32]"
          >
            Cancel &amp; Get Full Refund
          </Link>
        </div>

        {/* Right Column: Available Nearby with Unclipped Sonar Button */}
        <div className="space-y-3 @3xl:col-span-7">
          <h2 className="font-display text-[15px] font-bold text-[#302421]">
            Available Nearby
          </h2>

          <section className="overflow-visible rounded-[20px] border-[1.5px] border-[#E63E32] bg-white p-4 shadow-card">
            <div className="flex items-center gap-3">
              <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#302421] font-display text-[14px] font-bold text-white">
                MA
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-[15px] font-bold text-[#302421]">
                    Mas Andi
                  </span>
                  <span className="rounded-[7px] bg-[#E63E32] px-2 py-0.5 text-[10.5px] font-bold text-white">
                    Recommended
                  </span>
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-[12px] text-[#7A6A65]">
                  <Star
                    size={12}
                    strokeWidth={1.65}
                    className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                  />
                  <span>4.8 • 2.4 km • Slot 11:00–13:00</span>
                </p>
              </div>
            </div>

            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-[8px] bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-semibold text-[#15803D]">
              <CheckCircle2
                size={12}
                strokeWidth={1.65}
                className="shrink-0"
              />
              <span>KTP Verified • Same slot, same fee • Brief attached</span>
            </div>

            <div className="mt-3 overflow-visible">
              <SonarRebookButton
                label="1-Tap Rebook"
                disabled={submitting}
                onClick={handleRebookAndi}
              />
            </div>
          </section>

          <section className="flex items-center gap-3 rounded-[20px] border border-[#EFE3DE] bg-white p-3.5 shadow-card">
            <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#FFD5CF] font-display text-[14px] font-bold text-[#E63E32]">
              BR
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-display text-[15px] font-bold text-[#302421]">
                Bang Reza
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[12px] text-[#7A6A65]">
                <Star
                  size={12}
                  strokeWidth={1.65}
                  className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                />
                <span>4.8 • 3.1 km</span>
              </div>
              <div className="mt-0.5 text-[12px] font-semibold text-[#302421]">
                Slot 13:00–15:00
              </div>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSelectReza}
              className="flex h-9 w-[72px] shrink-0 items-center justify-center rounded-[12px] border border-[#302421] bg-white font-display text-[13px] font-bold text-[#302421] hover:bg-[#FFF1EC] disabled:opacity-60"
            >
              Select
            </button>
          </section>

          <Link
            href="/home"
            className="block pb-2 text-center text-[13px] font-bold text-[#E63E32] @3xl:hidden"
          >
            Cancel &amp; Get Full Refund
          </Link>
        </div>
      </div>
    </div>
  );
}
