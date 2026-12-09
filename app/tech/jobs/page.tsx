"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  Lock,
  MapPin,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationCenter";
import { HandyMascot } from "@/components/HandyMascot";
import {
  formatCountdown,
  formatRupiah,
  getInitials,
  useDemoApp,
} from "@/components/DemoAppProvider";

export default function TechJobsPage() {
  const router = useRouter();
  const {
    activeBookingId,
    liveBooking,
    liveBookingsRole,
    technicianProfile,
    isOnline,
    setIsOnline,
    pendingPayout,
    bookingStage,
    countdownSeconds,
    triageInput,
    triageResult,
    userLocation,
    selectedSlotLabel,
    selectedTechName,
    acceptIncomingJob,
    declineIncomingJob,
    refreshBookings,
  } = useDemoApp();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void refreshBookings("technician");
  }, [refreshBookings]);

  const initials = getInitials(selectedTechName || technicianProfile.fullName);
  const issuePhoto = triageInput.photoUrl || "/demo/ac-leaking.jpg";
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  const techBooking = liveBookingsRole === "technician" ? liveBooking : null;
  const isAddressMasked =
    techBooking?.address_masked ??
    (bookingStage === "waiting_confirmation" ||
      bookingStage === "fallback_rebook");
  const displayMaskedArea =
    techBooking?.masked_area?.trim() || userLocation.area || "Kukusan, Depok";
  const displayFullAddress =
    !isAddressMasked && techBooking?.full_address?.trim()
      ? techBooking.full_address.trim()
      : null;

  async function handleAccept() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await acceptIncomingJob();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to accept job right now.");
      return;
    }
    router.push("/tech/active-job");
  }

  async function handleDecline() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await declineIncomingJob();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to decline job right now.");
    }
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6]">
      {/* Solid Dark Cocoa Header */}
      <header className="w-full bg-[#302421] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-9 text-white">
        <div className="w-full">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsOnline(!isOnline)}
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-white/15 bg-white/10 px-3 text-[12.5px] font-bold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isOnline ? "bg-[#15803D]" : "bg-[#6B625E]"
                }`}
              />
              <span>{isOnline ? "Online · Taking Jobs" : "Offline"}</span>
            </button>

            <div className="shrink-0">
              <NotificationBell darkSurface />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 text-left">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-center font-display text-[15px] font-extrabold text-white">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate font-display text-[19px] font-extrabold text-white">
                  {selectedTechName || technicianProfile.fullName}
                </h1>
                <span
                  title="3-Tier Verified"
                  className="inline-flex shrink-0 items-center"
                >
                  <BadgeCheck
                    aria-label="3-Tier Verified"
                    strokeWidth={2}
                    className="h-4 w-4 shrink-0 text-[#22C55E]"
                  />
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-white/80">
                {technicianProfile.specialty} · Margonda, Depok
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Overlapping Flat Sheet */}
      <main className="-mt-5 w-full flex-1 rounded-t-[20px] bg-[#F6F6F6] px-5 pt-5 pb-8">
        {/* Flat KPI Strip */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#E6E1DE] bg-white p-3.5 text-left">
            <div className="text-[11.5px] font-semibold text-[#6B625E]">
              Protected Earnings
            </div>
            <div className="mt-0.5 font-display text-[18px] font-extrabold text-[#302421]">
              {formatRupiah(pendingPayout)}
            </div>
          </div>
          <div className="rounded-xl border border-[#E6E1DE] bg-white p-3.5 text-left">
            <div className="text-[11.5px] font-semibold text-[#6B625E]">
              Verified Jobs Done
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 font-display text-[18px] font-extrabold text-[#302421]">
              <span>42 jobs · 4.9</span>
              <Star
                size={15}
                strokeWidth={1.75}
                className="fill-[#F59E0B] text-[#F59E0B]"
              />
            </div>
          </div>
        </section>

        <div className="mt-4 grid grid-cols-1 gap-4">
          {/* Incoming or Active Job Card */}
          <div>
            {bookingStage === "idle" ? (
              <section className="rounded-xl border border-[#E6E1DE] bg-white p-5 text-left">
                <div className="flex items-center gap-3">
                  <HandyMascot pose="idle" size={56} className="shrink-0" />
                  <div>
                    <h2 className="font-display text-[15px] font-extrabold text-[#302421]">
                      Waiting for New Requests in Depok
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
                      No live booking yet. Enter Homeowner view to book a
                      specialist, then return here to accept &amp; quote.
                    </p>
                  </div>
                </div>
              </section>
            ) : bookingStage === "fallback_rebook" ? (
              <section className="rounded-xl border border-[#E6E1DE] bg-white p-5 text-left">
                <div className="flex items-center gap-3">
                  <HandyMascot pose="waiting" size={56} className="shrink-0" />
                  <div>
                    <h2 className="font-display text-[15px] font-extrabold text-[#302421]">
                      Request Reassigned
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
                      Order #{shortOrderId} is queued for 1-Tap Rebook to
                      another nearby specialist.
                    </p>
                  </div>
                </div>
              </section>
            ) : (
              <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[15px] font-extrabold text-[#302421]">
                    {bookingStage === "accepted"
                      ? "Job Accepted · Send Quote"
                      : bookingStage === "quote_sent"
                        ? "Quote Sent · Awaiting Approval"
                        : bookingStage === "in_progress"
                          ? "Repair Approved · Upload Proof"
                          : bookingStage === "declined_report_required"
                            ? "Quote Declined · Report Required"
                            : bookingStage === "handover_completed"
                              ? "Inspection Report Submitted"
                              : bookingStage === "completed"
                                ? "Completion Stage"
                                : "New Job Request"}
                  </span>
                  <span className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E63E32] bg-[#FEF2F2] px-2 text-[11.5px] font-bold text-[#E63E32]">
                    <Clock size={12} strokeWidth={1.75} />
                    <span>{formatCountdown(countdownSeconds)}</span>
                  </span>
                </div>

                {/* Customer Summary */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <div className="font-bold text-[#302421]">
                    Rani · {displayMaskedArea} (#{shortOrderId})
                  </div>
                  <span className="rounded-md border border-[#15803D] bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                    Rp 35,000 Paid · Protected
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[#6B625E]">
                  <MapPin
                    size={13}
                    strokeWidth={1.65}
                    className="shrink-0 text-[#E63E32]"
                  />
                  <span>
                    Slot {selectedSlotLabel} · {displayMaskedArea}
                  </span>
                </div>

                {isAddressMasked ? (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#F8C9C5] bg-[#FEECEB] px-2.5 py-1 text-[11px] font-bold text-[#B91C1C]">
                    <Lock size={12} strokeWidth={1.85} className="shrink-0" />
                    <span>Exact address locked until accepted (UU PDP)</span>
                  </div>
                ) : displayFullAddress ? (
                  <div className="mt-2 rounded-lg border border-[#15803D]/30 bg-[#F0FDF4] px-3 py-2 text-left">
                    <div className="flex items-center gap-1 text-[10.5px] font-bold text-[#15803D]">
                      <ShieldCheck size={12} strokeWidth={1.9} />
                      <span>Full address unlocked</span>
                    </div>
                    <p className="mt-0.5 text-[12px] font-semibold text-[#302421]">
                      {displayFullAddress}
                    </p>
                  </div>
                ) : null}

                {/* Field Photo & Handy AI Brief Box */}
                <div className="mt-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={issuePhoto}
                      alt="Homeowner uploaded issue"
                      className="h-16 w-16 shrink-0 rounded-lg border border-[#E6E1DE] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[#302421]">
                        {triageResult.issue_summary}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-[1.4] text-[#6B625E]">
                        {triageResult.job_brief}
                      </p>
                    </div>
                  </div>
                  {triageResult.safety_alert && (
                    <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-[#B91C1C] bg-[#FEF3C7] p-2 text-[11.5px] font-semibold text-[#302421]">
                      <AlertTriangle
                        size={14}
                        strokeWidth={1.75}
                        className="mt-0.5 shrink-0 text-[#B91C1C]"
                      />
                      <span>{triageResult.safety_alert}</span>
                    </div>
                  )}
                </div>

                {errorMsg && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-[12px] font-semibold text-[#991B1B]">
                    <AlertTriangle
                      size={15}
                      strokeWidth={1.75}
                      className="mt-0.5 shrink-0"
                    />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {bookingStage === "waiting_confirmation" ? (
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleDecline}
                      className="flex h-12 items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 text-center font-display text-[13.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleAccept}
                      className="flex h-12 items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[13.5px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                    >
                      {submitting ? "Accepting..." : "Accept Job"}
                    </button>
                  </div>
                ) : bookingStage === "declined_report_required" ||
                  bookingStage === "handover_completed" ? (
                  <Link
                    href="/tech/inspection-report"
                    className="mt-4 flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[13.5px] font-bold text-white"
                  >
                    Open Diagnostic Handover Report →
                  </Link>
                ) : (
                  <Link
                    href="/tech/active-job"
                    className="mt-4 flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[13.5px] font-bold text-white"
                  >
                    Open Active Job Workspace →
                  </Link>
                )}
              </section>
            )}
          </div>

          {/* Quick Links */}
          <div className="space-y-2.5">
            <h2 className="text-left font-display text-[14.5px] font-extrabold text-[#302421]">
              Technician Tools
            </h2>
            <div className="divide-y divide-[#EFECE9] overflow-hidden rounded-xl border border-[#E6E1DE] bg-white">
              <Link
                href="/tech/active-job"
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-[#F6F6F6] text-[#302421]">
                    <Wrench size={16} strokeWidth={1.65} />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-bold text-[#302421]">
                      Active Job &amp; Quote Builder
                    </div>
                    <div className="text-[11.5px] text-[#6B625E]">
                      Send itemized quote &amp; upload completion proof
                    </div>
                  </div>
                </div>
                <ChevronRight size={16} strokeWidth={1.75} className="text-[#6B625E]" />
              </Link>

              <Link
                href="/tech/inspection-report"
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-[#F6F6F6] text-[#302421]">
                    <FileText size={16} strokeWidth={1.65} />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-bold text-[#302421]">
                      Diagnostic Handover Report
                    </div>
                    <div className="text-[11.5px] text-[#6B625E]">
                      Inspection protection &amp; carry-forward proof (Rp 35,000)
                    </div>
                  </div>
                </div>
                <ChevronRight size={16} strokeWidth={1.75} className="text-[#6B625E]" />
              </Link>

              <Link
                href="/tech/schedule"
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-[#F6F6F6] text-[#302421]">
                    <CalendarDays size={16} strokeWidth={1.65} />
                  </span>
                  <div>
                    <div className="text-[13.5px] font-bold text-[#302421]">
                      Manage Schedule Blocks
                    </div>
                    <div className="text-[11.5px] text-[#6B625E]">
                      1-tap block offline jobs &amp; working hours
                    </div>
                  </div>
                </div>
                <ChevronRight size={16} strokeWidth={1.75} className="text-[#6B625E]" />
              </Link>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#E6E1DE] bg-white p-3.5 text-left text-[12px] text-[#6B625E]">
              <ShieldCheck size={16} strokeWidth={1.75} className="shrink-0 text-[#15803D]" />
              <span>
                Rp 35,000 inspection fees are protected even if homeowner
                declines full repair.
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
