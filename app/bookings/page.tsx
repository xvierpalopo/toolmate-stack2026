"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  Check,
  ChevronLeft,
  Clock,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { DepokMap } from "@/components/DepokMap";
import { NotificationBell } from "@/components/NotificationCenter";
import { FALLBACK_TECHNICIANS } from "@/lib/demoFallback";
import { formatCountdown, useDemoApp } from "@/components/DemoAppProvider";

export default function BookingsTrackingPage() {
  const router = useRouter();
  const {
    activeBookingId,
    selectedTechId,
    selectedTechName,
    technicianProfile,
    homeownerProfile,
    userLocation,
    countdownSeconds,
    bookingStage,
    liveTechnicians,
    isOutsideDepokPilot,
    liveGpsActive,
    stopLiveGps,
    setActiveRole,
    refreshBookings,
    refreshTechnicians,
    expireBookingSla,
  } = useDemoApp();

  const [expiring, setExpiring] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void refreshBookings("homeowner");
    void refreshTechnicians("all");
  }, [refreshBookings, refreshTechnicians]);

  const safeSeconds = Math.max(0, countdownSeconds);
  const progressPct = Math.max(
    4,
    Math.min(100, Math.round((safeSeconds / 900) * 100))
  );

  const mapSource =
    liveTechnicians.length > 0 ? liveTechnicians : FALLBACK_TECHNICIANS;
  const mapTechs = mapSource;
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  const techAccepted =
    bookingStage === "accepted" ||
    bookingStage === "quote_sent" ||
    bookingStage === "in_progress" ||
    bookingStage === "completed";

  const quoteReady =
    bookingStage === "quote_sent" ||
    bookingStage === "in_progress" ||
    bookingStage === "completed";

  const repairDone = bookingStage === "completed";

  async function handleSimulateExpire() {
    if (expiring) return;
    setExpiring(true);
    setErrorMsg(null);
    const res = await expireBookingSla();
    setExpiring(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to expire booking window.");
      return;
    }
    router.push("/bookings/fallback");
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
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
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421]">
            Live Order Tracking
          </h1>
          <p className="text-[12px] text-[#6B625E]">#{shortOrderId}</p>
        </div>
        <div>
          <NotificationBell />
        </div>
      </header>

      {bookingStage === "idle" ? (
        <section className="mt-4 rounded-xl border border-[#E6E1DE] bg-white p-6 text-left">
          <h2 className="font-display text-[17px] font-extrabold text-[#302421]">
            No Active Booking Yet
          </h2>
          <p className="mt-1 text-[13px] text-[#6B625E]">
            Scan a home repair issue or choose a verified Depok technician to
            lock a protected slot.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link
              href="/scan"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#E63E32] px-4 font-display text-[13.5px] font-bold text-white"
            >
              <Camera size={15} strokeWidth={1.75} />
              <span>Scan Issue Photo</span>
            </Link>
            <Link
              href="/technicians"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 font-display text-[13.5px] font-bold text-[#302421] hover:bg-[#FAF8F7]"
            >
              Browse Technicians
            </Link>
          </div>
        </section>
      ) : (
        <div className="mt-3.5 grid grid-cols-1 gap-4">
          {/* Real Depok Map + Privacy Notice + Solid Timer Card */}
          <div className="space-y-3">
            <DepokMap
              compact
              hideOtherPins
              animateTechnicianAlongRoute={
                bookingStage === "accepted" || bookingStage === "in_progress"
              }
              technicians={mapTechs}
              selectedTechId={selectedTechId}
              userLat={userLocation.coords?.lat}
              userLng={userLocation.coords?.lng}
              userAreaLabel={`You · ${homeownerProfile.fullName}`}
            />

            {isOutsideDepokPilot && (
              <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E6E1DE] bg-[#FAF8F7] px-3.5 py-2.5 text-left">
                <p className="min-w-0 text-[11.5px] font-medium text-[#302421]">
                  {liveGpsActive
                    ? "Live GPS active · Showing real distance to our Depok pilot pros."
                    : "Showing real distance to our Depok pilot pros."}
                </p>
                <button
                  type="button"
                  onClick={() => stopLiveGps(true)}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#302421] bg-white px-2.5 text-[11px] font-bold text-[#302421] transition-colors hover:bg-[#F6F6F6]"
                >
                  Switch to Depok Pilot
                </button>
              </div>
            )}

            <section className="flex items-center gap-2.5 rounded-xl border border-[#E6E1DE] bg-white px-3.5 py-2.5 text-left">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  techAccepted
                    ? "bg-[#F0FDF4] text-[#15803D]"
                    : "bg-[#FEECEB] text-[#E63E32]"
                }`}
              >
                {techAccepted ? (
                  <ShieldCheck size={14} strokeWidth={1.75} className="shrink-0" />
                ) : (
                  <Lock size={14} strokeWidth={1.65} className="shrink-0" />
                )}
              </span>
              <div className="min-w-0 text-[12px] text-[#302421]">
                <div className="font-semibold">
                  {techAccepted
                    ? `Address shared with ${selectedTechName} for active job`
                    : "Exact address hidden until technician accepts"}
                </div>
                <div className="truncate text-[11px] text-[#6B625E]">
                  {techAccepted ? userLocation.address : userLocation.area}
                </div>
              </div>
            </section>

            <section className="rounded-xl bg-[#302421] p-4 text-left">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold text-white">
                    {bookingStage === "fallback_rebook"
                      ? "15-Minute Window Expired"
                      : techAccepted
                        ? `${selectedTechName} Confirmed Arrival`
                        : `Waiting for ${selectedTechName}`}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#D6CFCB]">
                    {techAccepted
                      ? "30-min travel buffer locked"
                      : "1-Tap Rebook unlocks if missed"}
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

              {bookingStage === "waiting_confirmation" && (
                <button
                  type="button"
                  disabled={expiring}
                  onClick={handleSimulateExpire}
                  className="mt-3 inline-flex h-9 items-center justify-center rounded-[10px] border border-white/25 bg-white/10 px-3 text-[12px] font-bold text-white transition-colors hover:bg-white/15 disabled:opacity-60"
                >
                  {expiring ? "Expiring Window..." : "Simulate 15m Timeout"}
                </button>
              )}

              {bookingStage === "quote_sent" && (
                <Link
                  href="/bookings/quote"
                  className="mt-3 inline-flex h-10 items-center justify-center rounded-[10px] bg-[#E63E32] px-4 text-center font-display text-[13px] font-bold text-white"
                >
                  Review Itemized Quote →
                </Link>
              )}
            </section>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-left text-[12px] font-semibold text-[#991B1B]">
                <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Vertical Timeline + Demo Shortcuts */}
          <div className="space-y-3">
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
                      Held safely until confirmed
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-white ${
                        techAccepted ? "bg-[#15803D]" : "bg-[#E63E32]"
                      }`}
                    >
                      {techAccepted ? (
                        <Check size={13} strokeWidth={1.65} className="shrink-0" />
                      ) : (
                        <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                      )}
                    </span>
                    <span
                      className={`h-6 w-0.5 ${
                        techAccepted ? "bg-[#15803D]" : "bg-[#E6E1DE]"
                      }`}
                    />
                  </div>
                  <div className="pb-3">
                    <div
                      className={`text-[13px] font-bold ${
                        techAccepted ? "text-[#302421]" : "text-[#E63E32]"
                      }`}
                    >
                      {techAccepted
                        ? `${selectedTechName} accepted booking`
                        : `Sending job brief to ${selectedTechName}`}
                    </div>
                    <div className="text-[11.5px] text-[#6B625E]">
                      {techAccepted
                        ? "Confirmed · traveling for on-site check"
                        : "Waiting response · brief + photo delivered"}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                        quoteReady
                          ? "bg-[#15803D] text-white"
                          : "border border-[#E6E1DE] bg-white text-[#9C928E]"
                      }`}
                    >
                      {quoteReady ? (
                        <Check size={13} strokeWidth={1.65} className="shrink-0" />
                      ) : (
                        "3"
                      )}
                    </span>
                    <span
                      className={`h-5 w-0.5 ${
                        quoteReady ? "bg-[#15803D]" : "bg-[#E6E1DE]"
                      }`}
                    />
                  </div>
                  <div className="pb-2.5">
                    <div
                      className={`text-[13px] font-semibold ${
                        quoteReady ? "font-bold text-[#302421]" : "text-[#9C928E]"
                      }`}
                    >
                      On-site inspection &amp; itemized quote
                    </div>
                    <div className="text-[11.5px] text-[#9C928E]">
                      {quoteReady ? "Itemized quote sent" : "Pending"}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                        repairDone
                          ? "bg-[#15803D] text-white"
                          : "border border-[#E6E1DE] bg-white text-[#9C928E]"
                      }`}
                    >
                      {repairDone ? (
                        <Check size={13} strokeWidth={1.65} className="shrink-0" />
                      ) : (
                        "4"
                      )}
                    </span>
                  </div>
                  <div>
                    <div
                      className={`text-[13px] font-semibold ${
                        repairDone ? "font-bold text-[#302421]" : "text-[#9C928E]"
                      }`}
                    >
                      Repair &amp; completion
                    </div>
                    <div className="text-[11.5px] text-[#9C928E]">
                      {repairDone ? "Ready for confirmation" : "Pending"}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <div className="rounded-xl border border-[#E6E1DE] bg-white p-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B625E]">
                <span>Role &amp; Stage Shortcuts</span>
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
      )}
    </div>
  );
}
