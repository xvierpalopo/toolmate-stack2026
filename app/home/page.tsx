"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  MapPin,
  Snowflake,
  Wrench,
  Zap,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationCenter";
import { LightSwitchToggle } from "@/components/LightSwitchToggle";
import { formatCountdown, useDemoApp } from "@/components/DemoAppProvider";

const SERVICES_LIST = [
  {
    label: "AC Repair",
    desc: "Leaks, weak cooling, routine wash",
    fee: "Rp 35,000 inspection",
    category: "ac",
    queryCategory: "AC",
    icon: Snowflake,
  },
  {
    label: "Plumbing",
    desc: "Pipe leaks, clogged sinks, pump fix",
    fee: "Rp 35,000 inspection",
    category: "plumbing",
    queryCategory: "Plumbing",
    icon: Wrench,
  },
  {
    label: "Electrical",
    desc: "Tripping MCB, outlets, wiring check",
    fee: "Rp 35,000 inspection",
    category: "electrical",
    queryCategory: "Electrical",
    icon: Zap,
  },
];

export default function HomeownerHomePage() {
  const {
    homeownerProfile,
    selectedTechName,
    bookingStage,
    completionStatus,
    countdownSeconds,
    triageResult,
    userLocation,
    liveGpsActive,
    setLocationModalOpen,
    refreshBookings,
  } = useDemoApp();

  useEffect(() => {
    void refreshBookings("homeowner");
  }, [refreshBookings]);

  const stageLabel =
    bookingStage === "idle"
      ? "No active booking yet — scan an issue"
      : completionStatus === "disputed"
        ? "Payout paused • Under review"
        : completionStatus === "completed"
          ? "Completed • Payment released"
          : bookingStage === "quote_sent"
            ? "Itemized quote ready"
            : bookingStage === "in_progress"
              ? "Repair in progress • Payment protected"
              : bookingStage === "accepted"
                ? `${selectedTechName} accepted • Preparing visit`
                : bookingStage === "declined_report_required"
                  ? "Quote declined • Report pending"
                  : bookingStage === "handover_completed"
                    ? "Inspection report attached"
                    : bookingStage === "fallback_rebook"
                      ? "Choose another technician"
                      : bookingStage === "completed"
                        ? "Repair completed • Confirm release"
                        : `Waiting confirmation · ${formatCountdown(countdownSeconds)} left`;

  const bookingHref =
    bookingStage === "idle"
      ? "/scan"
      : bookingStage === "quote_sent" ||
          bookingStage === "declined_report_required"
        ? "/bookings/quote"
        : bookingStage === "fallback_rebook"
          ? "/bookings/fallback"
          : bookingStage === "in_progress" || bookingStage === "completed"
            ? "/bookings/complete"
            : bookingStage === "handover_completed"
              ? "/tech/inspection-report"
              : "/bookings";

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)]">
      {/* Solid Dark Cocoa GoPay-style Full-Width Header */}
      <header className="w-full bg-[var(--bg-header)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-9 text-white">
        <div className="w-full">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="tm-tactile inline-flex h-9 max-w-[58%] items-center gap-1.5 rounded-[10px] border border-white/15 bg-white/10 px-3 text-left text-[12.5px] font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <MapPin
                size={14}
                strokeWidth={1.65}
                className="shrink-0 text-[var(--accent-primary)]"
              />
              <span className="truncate">{userLocation.area}</span>
              {liveGpsActive && (
                <span className="shrink-0 rounded border border-[var(--success-border)] bg-[var(--success-bg)] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[var(--success-fg)]">
                  Live GPS
                </span>
              )}
              <ChevronDown size={14} strokeWidth={1.65} className="shrink-0" />
            </button>

            <div className="shrink-0">
              <NotificationBell darkSurface />
            </div>
          </div>

          <div className="mt-5 text-left">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-[#D6CFCB]">
                  Hi, {homeownerProfile.fullName}
                </p>
                <h1 className="mt-1 whitespace-pre-line font-display text-[22px] font-extrabold leading-[1.2] tracking-tight text-white">
                  {"Safe, verified\nhome repairs."}
                </h1>
                <p className="mt-1.5 text-[13px] leading-snug text-[#E6E1DE]">
                  Rp 35,000 flat inspection. Pay repair after approval.
                </p>
              </div>
              <img
                src="/mascot/handy-idle.png"
                alt="Handy mascot"
                width={76}
                height={76}
                className="h-[76px] w-[76px] shrink-0 object-contain select-none"
              />
            </div>

            <Link
              href="/scan"
              data-tour="scan-cta"
              className="tm-tactile mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 text-center font-display text-[14.5px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Camera size={17} strokeWidth={1.75} className="shrink-0" />
              <span>Scan Issue Photo</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Light Content Sheet Overlapping Header */}
      <main className="-mt-4 flex-1 rounded-t-[24px] bg-[var(--bg-canvas)] px-5 pt-5 pb-12">
        <div className="w-full">
          <div className="grid grid-cols-1 gap-4">
            {/* Services: 1 vertical card with 3 flat rows */}
            <section data-tour="verified-pros">
              <h2 className="text-left font-display text-[15px] font-bold text-[var(--text-primary)]">
                Services
              </h2>
              <div className="mt-2 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] divide-y divide-[var(--border-divider)]">
                {SERVICES_LIST.map((svc, idx) => {
                  const Icon = svc.icon;
                  return (
                    <Link
                      key={svc.category}
                      href={`/scan?category=${svc.queryCategory}`}
                      style={{ "--i": idx } as React.CSSProperties}
                      className="tm-fade-up tm-tactile active:scale-[0.97] flex items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                        <Icon size={18} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
                          {svc.label}
                        </div>
                        <p className="truncate text-[12px] text-[var(--text-secondary)]">
                          {svc.desc} · {svc.fee}
                        </p>
                      </div>
                      <ChevronRight
                        size={16}
                        strokeWidth={1.75}
                        className="shrink-0 text-[var(--text-secondary)]"
                      />
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Active Booking */}
            <section>
              <h2 className="text-left font-display text-[15px] font-bold text-[var(--text-primary)]">
                Active Booking
              </h2>
              <Link
                href={bookingHref}
                className="mt-2 flex min-h-[74px] items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  {bookingStage === "idle" ? (
                    <Camera size={18} strokeWidth={1.75} />
                  ) : (
                    <Snowflake size={18} strokeWidth={1.75} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[14px] font-bold text-[var(--text-primary)]">
                    {bookingStage === "idle"
                      ? "Start a New Home Repair"
                      : `${triageResult.issue_summary.replace("Indoor Unit ", "")} · ${selectedTechName}`}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                    <Clock
                      size={12}
                      strokeWidth={1.65}
                      className="shrink-0 text-[var(--accent-primary)]"
                    />
                    <span className="truncate">{stageLabel}</span>
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[var(--text-secondary)]"
                />
              </Link>
            </section>

            {/* 2.5D Tactile Wall Light Switch (Bottom of Homeowner Home) */}
            <LightSwitchToggle className="mt-2" />
          </div>

          <p className="mt-6 text-center text-[11.5px] font-medium text-[var(--text-secondary)]">
            Support: help@toolmate.id · Depok Service Area
          </p>
        </div>
      </main>
    </div>
  );
}
