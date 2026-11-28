"use client";

import React from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  MapPin,
  Snowflake,
  Star,
  Wrench,
  Zap,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { NotificationBell } from "@/components/NotificationCenter";
import {
  formatCountdown,
  getInitials,
  useDemoApp,
} from "@/components/DemoAppProvider";

export default function HomeownerHomePage() {
  const {
    homeownerProfile,
    technicianProfile,
    selectedTechName,
    bookingStage,
    completionStatus,
    countdownSeconds,
    triageResult,
    userLocation,
    setLocationModalOpen,
  } = useDemoApp();

  const stageLabel =
    completionStatus === "disputed"
      ? "Payout Paused • Under Review"
      : completionStatus === "completed"
        ? "Completed • Escrow Released"
        : bookingStage === "quote_sent"
          ? "Itemized Quote Ready"
          : bookingStage === "fallback_rebook"
            ? "Choose Another Technician"
            : bookingStage === "completed"
              ? "Repair Completed • Confirm Release"
              : `Waiting Confirmation • ${formatCountdown(countdownSeconds)} left`;

  const bookingHref =
    bookingStage === "quote_sent"
      ? "/bookings/quote"
      : bookingStage === "fallback_rebook"
        ? "/bookings/fallback"
        : bookingStage === "completed"
          ? "/bookings/complete"
          : "/bookings";

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col bg-[#FFF8F5] px-4 pt-10 @2xl:px-5 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex min-w-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-[22px] font-extrabold leading-tight text-[#302421] @3xl:text-[26px]">
            Hi, {homeownerProfile.fullName}
          </h1>
          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full py-0.5 text-[12.5px] font-medium text-[#7A6A65] transition-colors hover:text-[#E63E32]"
          >
            <MapPin
              size={13}
              strokeWidth={1.65}
              className="shrink-0 text-[#E63E32]"
            />
            <span className="truncate">{userLocation.area}</span>
            <ChevronDown
              size={13}
              strokeWidth={1.65}
              className="shrink-0"
            />
          </button>
        </div>

        {/* Bell shows on mobile here; desktop uses TopNavBar bell */}
        <div className="shrink-0 @3xl:hidden">
          <NotificationBell />
        </div>
      </header>

      {/* Responsive 2-column grid on desktop */}
      <div className="mt-3.5 grid min-w-0 grid-cols-1 gap-4 @5xl:grid-cols-12">
        {/* Left Column (7/12) */}
        <div className="min-w-0 space-y-3.5 @5xl:col-span-7">
          {/* Ask Handy Hero Card */}
          <section className="relative overflow-hidden rounded-[24px] bg-cocoa-glow p-4 shadow-card @3xl:p-6">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[19px] font-extrabold leading-[1.2] text-white @3xl:text-[24px]">
                  Something broken at home?
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-snug text-[#D9CDC9] @3xl:text-[14px]">
                  Snap a photo. Get instant safety checks &amp; fair price ranges.
                </p>
                <Link
                  href="/scan"
                  className="mt-3.5 inline-flex h-[42px] max-w-full items-center gap-2 whitespace-nowrap rounded-[14px] bg-[#E63E32] px-3.5 font-display text-[13px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
                >
                  <Camera size={16} strokeWidth={1.75} className="shrink-0" />
                  <span>Scan Issue with Handy</span>
                </Link>
              </div>
              <div className="shrink-0 @3xl:mr-2">
                <HandyMascot
                  pose="idle"
                  size={104}
                  className="@2xl:h-[124px]! @2xl:w-[124px]!"
                />
              </div>
            </div>
          </section>

          {/* Services */}
          <section className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-[#302421]">
              Services
            </h2>
            <div className="mt-2 grid grid-cols-3 gap-2 @2xl:gap-2.5 @3xl:gap-3.5">
              {[
                { label: "AC Repair", category: "ac", icon: Snowflake },
                { label: "Plumbing", category: "plumbing", icon: Wrench },
                { label: "Electrical", category: "electrical", icon: Zap },
              ].map((svc) => {
                const Icon = svc.icon;
                return (
                  <Link
                    key={svc.category}
                    href={`/technicians?category=${svc.category}`}
                    className="flex h-[82px] min-w-0 flex-col items-center justify-center gap-2 rounded-[18px] border border-[#EFE3DE] bg-white px-1.5 text-center shadow-card transition-colors hover:border-[#E63E32] @3xl:h-[96px]"
                  >
                    <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#FFD5CF] text-[#E63E32]">
                      <Icon size={18} strokeWidth={1.75} />
                    </span>
                    <span className="truncate w-full text-[12px] font-semibold text-[#302421] @3xl:text-[13px]">
                      {svc.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column (5/12) */}
        <div className="min-w-0 space-y-4 @5xl:col-span-5">
          {/* Active Booking */}
          <section className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-[#302421]">
              Active Booking
            </h2>
            <Link
              href={bookingHref}
              className="mt-2 flex min-h-[68px] min-w-0 items-center gap-3 rounded-[18px] border border-[#EFE3DE] bg-white px-3.5 py-3 shadow-card transition-colors hover:border-[#E63E32]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#FFD5CF] text-[#E63E32]">
                <Snowflake size={19} strokeWidth={1.75} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="truncate font-display text-[14px] font-bold text-[#302421]">
                  {triageResult.issue_summary.replace("Indoor Unit ", "")} •{" "}
                  {selectedTechName}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[12px] text-[#7A6A65]">
                  <Clock
                    size={12}
                    strokeWidth={1.65}
                    className="shrink-0 text-[#E63E32]"
                  />
                  <span className="truncate">{stageLabel}</span>
                </div>
              </div>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-[#7A6A65]"
              />
            </Link>
          </section>

          {/* Technicians Nearby */}
          <section className="min-w-0 pb-2">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold text-[#302421]">
                Technicians Nearby
              </h2>
              <Link
                href="/technicians?category=ac"
                className="text-[12.5px] font-bold text-[#E63E32]"
              >
                See all
              </Link>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {[
                {
                  initials: getInitials(technicianProfile.fullName),
                  name: technicianProfile.fullName,
                  meta: "4.9 • 1.2 km",
                  dark: true,
                },
                {
                  initials: "MA",
                  name: "Mas Andi",
                  meta: "4.8 • 2.4 km",
                  dark: false,
                },
              ].map((tech) => (
                <Link
                  key={tech.name}
                  href="/technicians?category=ac"
                  className="min-w-0 rounded-[18px] border border-[#EFE3DE] bg-white p-3.5 shadow-card transition-colors hover:border-[#E63E32]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-[12px] font-bold ${
                        tech.dark
                          ? "bg-[#302421] text-white"
                          : "bg-[#FFD5CF] text-[#E63E32]"
                      }`}
                    >
                      {tech.initials}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-display text-[13px] font-bold text-[#302421]">
                        {tech.name}
                      </div>
                      <div className="flex items-center gap-1 text-[11.5px] text-[#7A6A65]">
                        <Star
                          size={11}
                          strokeWidth={1.65}
                          className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                        />
                        <span className="truncate">{tech.meta}</span>
                      </div>
                    </div>
                  </div>
                  <span className="mt-2.5 inline-flex items-center gap-1 rounded-[8px] bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                    <CheckCircle2
                      size={11}
                      strokeWidth={1.65}
                      className="shrink-0"
                    />
                    KTP Verified
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
