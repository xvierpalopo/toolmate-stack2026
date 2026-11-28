"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationCenter";
import {
  formatCountdown,
  formatRupiah,
  getInitials,
  useDemoApp,
} from "@/components/DemoAppProvider";

export default function TechIncomingJobsPage() {
  const router = useRouter();
  const {
    isOnline,
    setIsOnline,
    homeownerProfile,
    technicianProfile,
    privacyHideAddress,
    pendingPayout,
    countdownSeconds,
    bookingStage,
    triageInput,
    selectedSlotLabel,
    userLocation,
    acceptIncomingJob,
    declineIncomingJob,
    setActiveRole,
  } = useDemoApp();
  const [submitting, setSubmitting] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col bg-[#FFF8F5] @3xl:px-6 @3xl:pt-8">
      {/* Dark Cocoa Tech Header */}
      <header className="bg-cocoa-glow px-5 pt-11 pb-5 @3xl:rounded-[24px] @3xl:p-6 @3xl:shadow-card">
        <div className="flex items-center gap-3">
          <div className="relative flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-[#FFD5CF] font-display text-[16px] font-extrabold text-[#E63E32]">
            {getInitials(technicianProfile.fullName)}
            <span
              className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-[#302421] ${
                isOnline ? "bg-[#16A34A]" : "bg-[#7A6A65]"
              }`}
            />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="truncate font-display text-[16px] font-bold text-white @3xl:text-[20px]">
              {technicianProfile.fullName} • {technicianProfile.specialty}
            </h1>
            <span className="mt-1 inline-flex items-center gap-1 rounded-[7px] bg-[#16A34A] px-2 py-0.5 text-[10.5px] font-bold text-white">
              <CheckCircle2 size={10} strokeWidth={1.65} className="shrink-0" />
              KTP Verified
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="@3xl:hidden">
              <NotificationBell darkSurface />
            </div>

            <button
              type="button"
              onClick={() => setIsOnline(!isOnline)}
              className="flex h-[51px] w-[58px] shrink-0 flex-col items-center justify-center gap-1 rounded-[16px] border border-white/20 bg-white/10"
            >
              <span
                className={`relative flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                  isOnline ? "bg-[#16A34A]" : "bg-[#7A6A65]"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white transition-transform ${
                    isOnline ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
              <span className="text-[10.5px] font-semibold text-white">
                {isOnline ? "Online" : "Offline"}
              </span>
            </button>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 @3xl:max-w-md">
          <div className="rounded-[16px] border border-white/15 bg-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#D9CDC9]">
              <Wallet size={12} strokeWidth={1.65} className="shrink-0" />
              <span>Pending Payout</span>
            </div>
            <div className="mt-1 font-display text-[18px] font-extrabold text-white">
              {formatRupiah(pendingPayout)}
            </div>
          </div>
          <div className="rounded-[16px] border border-white/15 bg-white/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#D9CDC9]">
              <Calendar size={12} strokeWidth={1.65} className="shrink-0" />
              <span>Today&apos;s Jobs</span>
            </div>
            <div className="mt-1 font-display text-[18px] font-extrabold text-white">
              2
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 px-5 pt-4 @3xl:px-0">
        {bookingStage === "declined_report_required" && (
          <Link
            href="/tech/inspection-report"
            className="mb-3 flex items-center justify-between gap-2 rounded-[14px] border border-[#D97706] bg-[#FEF3C7] px-3.5 py-2.5 text-[12px] font-bold text-[#991B1B]"
          >
            <span>
              Quote declined • Submit Inspection Report to claim Rp 35,000
            </span>
            <span className="shrink-0 underline">Open →</span>
          </Link>
        )}

        <div className="flex items-center justify-between">
          <h2 className="font-display text-[15px] font-bold text-[#302421] @3xl:text-[17px]">
            Incoming Job Request
          </h2>
          <div className="flex items-center gap-2 text-[11.5px] font-bold">
            <Link href="/tech/active-job" className="text-[#E63E32]">
              Active Job
            </Link>
            <span className="text-[#D6CCC8]">|</span>
            <Link href="/tech/inspection-report" className="text-[#7A6A65]">
              Report (12)
            </Link>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
          <section className="rounded-[20px] border-[1.5px] border-[#E63E32] bg-white p-4 shadow-card @3xl:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold tracking-wide text-[#E63E32]">
                NEW REQUEST • AC Repair
              </span>
              <span className="inline-flex items-center gap-1 rounded-[10px] bg-[#E63E32] px-2.5 py-0.5 text-[11px] font-bold text-white">
                <Clock size={11} strokeWidth={1.65} className="shrink-0" />
                Respond in {formatCountdown(countdownSeconds)}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[14px] bg-[#EFE6DF]">
                <img
                  src={triageInput.photoUrl || "/demo/ac-leak.svg"}
                  alt="AC issue"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-[15px] font-bold text-[#302421]">
                  AC Indoor Unit Leaking
                </h3>
                <span className="mt-1 inline-flex items-center gap-1 rounded-[8px] border border-[#B91C1C] bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-bold text-[#991B1B]">
                  <AlertTriangle
                    size={11}
                    strokeWidth={1.65}
                    className="shrink-0"
                  />
                  Safety Alert: Near Socket
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-2 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] p-3 text-[12px]">
              <div className="flex items-center gap-1.5 font-display font-bold text-[#302421]">
                <ClipboardList
                  size={14}
                  strokeWidth={1.65}
                  className="shrink-0 text-[#E63E32]"
                />
                <span>Pre-Visit Job Brief</span>
              </div>

              <div className="flex items-start gap-2 text-[#302421]">
                <MapPin
                  size={14}
                  strokeWidth={1.65}
                  className="mt-0.5 shrink-0 text-[#E63E32]"
                />
                <span>
                  Customer: {homeownerProfile.fullName} • {userLocation.area} (1.2 km)
                </span>
              </div>

              <div className="flex items-start gap-2 text-[#7A6A65]">
                <Lock size={14} strokeWidth={1.65} className="mt-0.5 shrink-0" />
                <span>
                  {privacyHideAddress
                    ? "Address unlocked after you accept"
                    : userLocation.address}
                </span>
              </div>

              <div className="flex items-start gap-2 text-[#302421]">
                <Clock
                  size={14}
                  strokeWidth={1.65}
                  className="mt-0.5 shrink-0 text-[#E63E32]"
                />
                <span>
                  Slot: Today, {selectedSlotLabel} (+30m travel buffer)
                </span>
              </div>

              <div className="flex items-start gap-2 text-[#302421]">
                <AlertTriangle
                  size={14}
                  strokeWidth={1.65}
                  className="mt-0.5 shrink-0 text-[#D97706]"
                />
                <span>
                  Symptoms: Water dripping from indoor unit, blowing warm air.
                </span>
              </div>

              <div className="flex items-center gap-1.5 rounded-[10px] bg-[#F0FDF4] px-2.5 py-1.5 font-bold text-[#15803D]">
                <ShieldCheck size={14} strokeWidth={1.65} className="shrink-0" />
                <span>Inspection Fee: Rp 35,000 • Paid</span>
              </div>
            </div>

            <div className="mt-3.5 flex gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (submitting) return;
                  setSubmitting(true);
                  declineIncomingJob();
                  setActiveRole("homeowner");
                  router.push("/bookings/fallback");
                }}
                className="flex h-[50px] w-[112px] shrink-0 items-center justify-center rounded-[14px] border border-[#7A6A65] bg-white font-display text-[14px] font-bold text-[#7A6A65] hover:bg-[#FFF1EC] disabled:opacity-60"
              >
                Decline
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (submitting) return;
                  setSubmitting(true);
                  acceptIncomingJob();
                  router.push("/tech/active-job");
                }}
                className="flex h-[50px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                <Check size={17} strokeWidth={1.75} className="shrink-0" />
                <span>Accept Job</span>
              </button>
            </div>
          </section>

          <div className="space-y-3 @3xl:col-span-5">
            <div className="flex items-center gap-2.5 rounded-[14px] border border-[#EFE3DE] bg-white p-3.5 text-[12px] leading-snug text-[#7A6A65] shadow-card">
              <Calendar
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-[#E63E32]"
              />
              <span>
                Accepting auto-locks 11:00 – 13:00 + 30m travel buffer in My
                Schedule.
              </span>
            </div>

            <div className="hidden @3xl:block rounded-[18px] border border-[#EFE3DE] bg-white p-4 shadow-card">
              <h3 className="font-display text-[14px] font-bold text-[#302421]">
                Quick Technician Links
              </h3>
              <div className="mt-3 space-y-2 text-[13px] font-semibold">
                <Link
                  href="/tech/active-job"
                  className="block rounded-[12px] bg-[#FFF8F5] px-3 py-2 text-[#302421] hover:bg-[#FFF1EC]"
                >
                  Active Job &amp; Send Quote →
                </Link>
                <Link
                  href="/tech/inspection-report"
                  className="block rounded-[12px] bg-[#FFF8F5] px-3 py-2 text-[#302421] hover:bg-[#FFF1EC]"
                >
                  Verified Inspection Report →
                </Link>
                <Link
                  href="/tech/schedule"
                  className="block rounded-[12px] bg-[#FFF8F5] px-3 py-2 text-[#302421] hover:bg-[#FFF1EC]"
                >
                  My Schedule (1-Tap Grid) →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
