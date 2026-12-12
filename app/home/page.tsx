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
import {
  getBookingStatusMeta,
  getHomeownerBookingRoute,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";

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
    liveBooking,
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

  const dbStatus = liveBooking?.status ?? null;
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const stageLabel =
    bookingStage === "idle" || !dbStatus
      ? "No active booking yet — scan an issue"
      : dbStatus === "WAITING_TECH"
        ? `Waiting for ${selectedTechName} · ${formatCountdown(countdownSeconds)} left`
        : dbStatus === "ACCEPTED"
          ? `${selectedTechName} accepted · Preparing visit`
          : getBookingStatusMeta(dbStatus).label;

  const bookingHref =
    bookingStage === "idle" || !dbStatus
      ? "/scan"
      : getHomeownerBookingRoute(dbStatus, {
          disputeOrigin: liveBooking?.issue_report?.dispute_origin ?? null,
          issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
          hasHandoverReport,
        });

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
            <div className="flex items-center justify-between gap-4">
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
              <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] p-1.5">
                <img
                  src="/mascot/handy-idle.png"
                  alt="Handy mascot"
                  width={84}
                  height={84}
                  className="tm-handy-float h-[84px] w-[84px] object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.28)] select-none"
                />
              </div>
            </div>

            <Link
              href="/scan"
              data-tour="scan-cta"
              className="tm-tactile mt-4 flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--accent-primary)] px-5 text-center font-display text-[14.5px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Camera size={17} strokeWidth={1.75} className="shrink-0" />
              <span>Scan &amp; Consult Issue</span>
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
