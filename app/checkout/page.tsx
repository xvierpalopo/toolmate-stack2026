"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  FileText,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { formatCountdown, useDemoApp } from "@/components/DemoAppProvider";

export default function CheckoutPage() {
  const router = useRouter();
  const {
    selectedTechName,
    selectedTechInitials,
    selectedTechSpecialty,
    selectedSlotLabel,
    userLocation,
    qrisSeconds,
    resetQrisTimer,
    simulatePaymentSuccess,
  } = useDemoApp();
  const [submitting, setSubmitting] = useState(false);

  const isExpired = qrisSeconds <= 0;

  function handleSimulatePayment() {
    if (submitting || isExpired) return;
    setSubmitting(true);
    simulatePaymentSuccess();
    router.push("/bookings");
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 pb-8 @3xl:px-6 @3xl:pt-8">
      {/* Top Row */}
      <div className="flex items-center justify-between">
        <Link
          href="/technicians"
          aria-label="Back to technician picker"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-[12px] border border-[#D97706] bg-[#FEF3C7] px-2.5 text-[11.5px] font-bold text-[#B45309]">
          <FlaskConical size={13} strokeWidth={1.65} className="shrink-0" />
          <span>Sandbox Mode</span>
        </span>
      </div>

      <h1 className="mt-3 font-display text-[22px] font-extrabold text-[#302421] @3xl:text-[26px]">
        Inspection Payment
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Booking Summary */}
        <div className="space-y-3 @3xl:col-span-6">
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#302421] font-display text-[11px] font-bold text-white">
                  {selectedTechInitials}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#7A6A65]">
                    Technician
                  </div>
                  <div className="text-[13.5px] font-bold text-[#302421]">
                    {selectedTechName} • {selectedTechSpecialty}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF1EE] text-[#E63E32]">
                  <Calendar size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#7A6A65]">
                    Schedule &amp; Area
                  </div>
                  <div className="text-[13.5px] font-bold text-[#302421]">
                    Today, {selectedSlotLabel} • {userLocation.area}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF1EE] text-[#E63E32]">
                  <FileText size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#7A6A65]">
                    Attachment
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Pre-Visit Job Brief + 1 Photo attached
                  </div>
                </div>
              </div>
            </div>

            <div className="my-3 h-px bg-[#F3E9E5]" />

            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#7A6A65]">Flat Inspection Fee</span>
              <span className="font-semibold text-[#302421]">Rp 35,000</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-display text-[15px] font-bold text-[#302421]">
                Total
              </span>
              <span className="font-display text-[18px] font-extrabold text-[#302421]">
                Rp 35,000
              </span>
            </div>
          </section>

          <div className="flex h-[38px] items-center justify-center gap-2 rounded-full bg-[#F0FDF4] text-[12.5px] font-bold text-[#166534]">
            <ShieldCheck
              size={15}
              strokeWidth={1.75}
              className="shrink-0 text-[#16A34A]"
            />
            <span>Protected by ToolMate Escrow</span>
          </div>
        </div>

        {/* Right Column: Dynamic QRIS + Action */}
        <div className="space-y-3 @3xl:col-span-6">
          <section className="flex flex-col items-center rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <div className="flex w-full items-center justify-between">
              <span className="font-display text-[18px] font-extrabold tracking-tight text-[#302421]">
                QRIS
              </span>
              <span className="text-[12px] font-semibold text-[#7A6A65]">
                Dynamic QR
              </span>
            </div>

            <div className="mt-2.5 flex h-[152px] w-[152px] items-center justify-center rounded-[14px] border border-[#EFE3DE] bg-white p-2">
              <img
                src="/demo/qris-dynamic.svg"
                alt="ToolMate Dynamic QRIS code"
                width={136}
                height={136}
                className={`h-[136px] w-[136px] ${isExpired ? "opacity-30" : ""}`}
              />
            </div>

            <div className="mt-2.5 font-display text-[24px] font-extrabold text-[#302421]">
              Rp 35,000
            </div>

            {isExpired ? (
              <button
                type="button"
                onClick={resetQrisTimer}
                className="mt-1.5 inline-flex h-8 items-center gap-1.5 rounded-[12px] bg-[#FEF3C7] px-3 text-[12px] font-bold text-[#B45309]"
              >
                <RefreshCw size={12} strokeWidth={1.65} className="shrink-0" />
                <span>QR Expired — Generate New QR</span>
              </button>
            ) : (
              <div className="mt-1.5 inline-flex h-[26px] items-center gap-1.5 rounded-[12px] bg-[#FFD5CF] px-3 text-[12px] font-bold text-[#E63E32]">
                <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                <span>Expires in {formatCountdown(qrisSeconds)}</span>
              </div>
            )}
          </section>

          <button
            type="button"
            disabled={submitting || isExpired}
            onClick={handleSimulatePayment}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            <Check size={17} strokeWidth={1.75} className="shrink-0" />
            <span>Simulate Payment Success</span>
          </button>
        </div>
      </div>
    </div>
  );
}
