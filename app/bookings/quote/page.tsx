"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ShieldCheck,
} from "lucide-react";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";

export default function QuoteApprovalPage() {
  const router = useRouter();
  const {
    activeBookingId,
    selectedTechName,
    selectedTechInitials,
    quoteItems,
    serverTotalQuote,
    serverRemainingAmount,
    triageResult,
    bookingStage,
    approveQuote,
    declineQuote,
    setActiveRole,
    refreshBookings,
  } = useDemoApp();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void refreshBookings("homeowner");
  }, [refreshBookings]);

  const totalCost =
    serverTotalQuote ?? quoteItems.reduce((sum, item) => sum + item.amount, 0);
  const remaining =
    serverRemainingAmount ?? Math.max(0, totalCost - 35000);

  const isDeclined =
    bookingStage === "declined_report_required" ||
    bookingStage === "handover_completed";
  const isInProgressOrDone =
    bookingStage === "in_progress" || bookingStage === "completed";
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  async function handleApprove() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await approveQuote();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to approve quote.");
      return;
    }
    router.push("/bookings/complete");
  }

  async function handleDecline() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await declineQuote();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to decline quote.");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-4 md:px-6 md:pt-8">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/bookings"
          aria-label="Back to tracking"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="text-left">
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] md:text-[22px]">
            Review Repair Quote
          </h1>
          <p className="text-[12px] text-[#6B625E]">#{shortOrderId}</p>
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Left Column: Banner + Quote Breakdown */}
        <div className="space-y-3 md:col-span-7">
          <section className="flex items-center gap-3 rounded-xl bg-[#302421] p-3.5 text-left">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-center font-display text-[12.5px] font-extrabold text-[#E63E32]">
              {selectedTechInitials}
            </span>
            <p className="text-[13.5px] font-bold leading-snug text-white">
              {selectedTechName} sent an itemized quote
            </p>
          </section>

          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-center justify-between text-[12px] text-[#6B625E]">
              <span className="font-semibold">Itemized Repair Quote</span>
              <span>Server-Verified Total</span>
            </div>

            <h2 className="mt-2 font-display text-[16px] font-extrabold leading-snug text-[#302421]">
              {triageResult.issue_summary}
            </h2>

            <div className="mt-3 space-y-2 text-[13px]">
              {quoteItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-[#302421]"
                >
                  <span className="truncate">{item.label}</span>
                  <span className="shrink-0 font-semibold">
                    {formatRupiah(item.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="my-3 h-px bg-[#EFECE9]" />

            <div className="flex items-center justify-between text-[13px] font-semibold text-[#302421]">
              <span>Total Repair Cost</span>
              <span>{formatRupiah(totalCost)}</span>
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[13px] font-semibold text-[#15803D]">
              <span>Less Inspection Fee Paid</span>
              <span>-Rp 35,000</span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 py-3">
              <span className="text-[13px] font-semibold text-[#302421]">
                Remaining to Pay
              </span>
              <span className="font-display text-[20px] font-extrabold text-[#302421]">
                {formatRupiah(remaining)}
              </span>
            </div>

            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#F0FDF4] px-2.5 py-1 text-[11.5px] font-semibold text-[#15803D]">
              <CheckCircle2
                size={13}
                strokeWidth={1.65}
                className="shrink-0"
              />
              <span>
                Within Handy&apos;s estimate • Rp{" "}
                {Math.round(triageResult.estimated_price_min / 1000)}k –{" "}
                {Math.round(triageResult.estimated_price_max / 1000)}k
              </span>
            </div>
          </section>
        </div>

        {/* Right Column: Payment Selector + 1-Row Decline/Approve Actions */}
        <div className="space-y-3 md:col-span-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-left text-[12px] font-semibold text-[#991B1B]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isDeclined ? (
            <div className="space-y-3 rounded-xl border border-[#D97706] bg-[#FEF3C7] p-4 text-left text-[13px] text-[#78350F]">
              <p className="font-display font-bold text-[#991B1B]">
                {bookingStage === "handover_completed"
                  ? "Inspection Report Completed"
                  : "Quote Declined"}
              </p>
              <p className="text-[12.5px] leading-snug">
                {bookingStage === "handover_completed"
                  ? `${selectedTechName} submitted the Verified Inspection Report and Rp 35,000 has been released.`
                  : `${selectedTechName} must submit a Verified Inspection Report before claiming the Rp 35,000 inspection fee.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveRole("technician");
                  router.push("/tech/inspection-report");
                }}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[13.5px] font-bold text-white"
              >
                Open Tech Report (12) →
              </button>
            </div>
          ) : isInProgressOrDone ? (
            <div className="space-y-3 rounded-xl border border-[#15803D] bg-[#F0FDF4] p-4 text-left text-[13px] text-[#15803D]">
              <div className="flex items-center gap-2 font-display font-bold">
                <CheckCircle2
                  size={18}
                  strokeWidth={1.75}
                  className="shrink-0"
                />
                <span>
                  {bookingStage === "in_progress"
                    ? "Quote Approved · Repair in Progress"
                    : "Repair Completion Ready"}
                </span>
              </div>
              <p className="text-[12.5px]">
                Remaining {formatRupiah(remaining)} is secured in Escrow.
              </p>
              <Link
                href="/bookings/complete"
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] text-center font-display text-[14px] font-bold text-white"
              >
                Go to Completion Tracker →
              </Link>
              {bookingStage === "in_progress" && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveRole("technician");
                    router.push("/tech/active-job");
                  }}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#15803D] bg-white text-center text-[12.5px] font-bold text-[#15803D] hover:bg-[#FAF8F7]"
                >
                  <ArrowLeftRight size={13} strokeWidth={1.75} />
                  <span>Act as Tech → Mark Repair Complete</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#E6E1DE] bg-white p-4">
              <PaymentMethodSelector />

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDecline}
                  className="flex h-12 flex-1 items-center justify-center rounded-xl border border-[#302421] bg-white px-3 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  Decline
                </button>
                <button
                  type="button"
                  disabled={submitting || bookingStage !== "quote_sent"}
                  onClick={handleApprove}
                  className="flex h-12 flex-[1.9] items-center justify-center gap-1.5 rounded-xl bg-[#E63E32] px-2.5 text-center font-display text-[13px] font-bold whitespace-nowrap text-white focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60 sm:text-[13.5px]"
                >
                  <ShieldCheck
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0"
                  />
                  <span>
                    {submitting
                      ? "Securing Escrow..."
                      : `Approve & Pay ${formatRupiah(remaining)}`}
                  </span>
                </button>
              </div>

              {bookingStage !== "quote_sent" && (
                <p className="text-center text-[11.5px] font-semibold text-[#B45309]">
                  Waiting for technician to send an itemized quote first.
                </p>
              )}

              <p className="text-center text-[11.5px] text-[#6B625E]">
                Declining requires an inspection report from the tech.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
