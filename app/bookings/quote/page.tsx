"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronLeft, ShieldCheck } from "lucide-react";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";

export default function QuoteApprovalPage() {
  const router = useRouter();
  const {
    selectedTechName,
    selectedTechInitials,
    quoteItems,
    triageResult,
    bookingStage,
    approveQuote,
    declineQuote,
    reopenQuoteDemo,
    setActiveRole,
  } = useDemoApp();

  const totalCost = quoteItems.reduce((sum, item) => sum + item.amount, 0);
  const remaining = Math.max(0, totalCost - 35000);
  const isDeclined = bookingStage === "declined_report_required";
  const isApproved = bookingStage === "completed";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-10 pb-4 @3xl:px-6 @3xl:pt-8">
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
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[22px]">
            Live Order Tracking
          </h1>
          <p className="text-[12px] text-[#6B625E]">#TM-2026-084</p>
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Banner + Quote Breakdown */}
        <div className="space-y-3 @3xl:col-span-7">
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
              <span>Sent 11:42</span>
            </div>

            <h2 className="mt-2 font-display text-[16px] font-extrabold leading-snug text-[#302421]">
              Clogged AC Drain Line &amp; Cracked Drain Hose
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
        <div className="space-y-3 @3xl:col-span-5">
          {isDeclined ? (
            <div className="space-y-3 rounded-xl border border-[#D97706] bg-[#FEF3C7] p-4 text-left text-[13px] text-[#78350F]">
              <p className="font-display font-bold text-[#991B1B]">
                Quote Declined
              </p>
              <p className="text-[12.5px] leading-snug">
                {selectedTechName} must submit a Verified Inspection Report before claiming the Rp 35,000 inspection fee.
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
              <button
                type="button"
                onClick={reopenQuoteDemo}
                className="w-full text-center text-[12px] font-bold text-[#991B1B] underline"
              >
                Reopen Quote (Demo)
              </button>
            </div>
          ) : isApproved ? (
            <div className="space-y-3 rounded-xl border border-[#15803D] bg-[#F0FDF4] p-4 text-left text-[13px] text-[#15803D]">
              <div className="flex items-center gap-2 font-display font-bold">
                <CheckCircle2
                  size={18}
                  strokeWidth={1.75}
                  className="shrink-0"
                />
                <span>Quote Approved</span>
              </div>
              <p className="text-[12.5px]">
                Remaining {formatRupiah(remaining)} is secured in Escrow.
              </p>
              <Link
                href="/bookings/complete"
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] text-center font-display text-[14px] font-bold text-white"
              >
                Go to Repair Completion →
              </Link>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#E6E1DE] bg-white p-4">
              <PaymentMethodSelector />

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={declineQuote}
                  className="flex h-12 flex-1 items-center justify-center rounded-xl border border-[#302421] bg-white px-3 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    approveQuote();
                    router.push("/bookings/complete");
                  }}
                  className="flex h-12 flex-[1.9] items-center justify-center gap-1.5 rounded-xl bg-[#E63E32] px-2.5 text-center font-display text-[13px] font-bold whitespace-nowrap text-white focus-visible:outline-2 focus-visible:outline-[#E63E32] sm:text-[13.5px]"
                >
                  <ShieldCheck
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0"
                  />
                  <span>Approve &amp; Pay {formatRupiah(remaining)}</span>
                </button>
              </div>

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
