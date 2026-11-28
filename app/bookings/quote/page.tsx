"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronLeft, ShieldCheck } from "lucide-react";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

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
        <div>
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[24px]">
            Live Order Tracking
          </h1>
          <p className="text-[12px] text-[#7A6A65]">#TM-2026-084</p>
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Banner + Quote Breakdown */}
        <div className="space-y-3.5 @3xl:col-span-7">
          <section className="flex items-center gap-3 rounded-[18px] bg-[#302421] p-3.5 shadow-card">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#FFD5CF] font-display text-[13px] font-extrabold text-[#E63E32]">
              {selectedTechInitials}
            </span>
            <p className="text-[13.5px] font-bold leading-snug text-white">
              {selectedTechName} is On-Site &amp; sent an Itemized Quote
            </p>
          </section>

          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-[12px] text-[#7A6A65]">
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

            <div className="my-3 h-px bg-[#E5D6CF]" />

            <div className="flex items-center justify-between text-[13px] font-semibold text-[#302421]">
              <span>Total Repair Cost</span>
              <span>{formatRupiah(totalCost)}</span>
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[13px] font-semibold text-[#16A34A]">
              <span>Less Inspection Fee Paid</span>
              <span>-Rp 35,000</span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 py-3">
              <span className="max-w-[150px] text-[12.5px] font-semibold leading-tight text-[#302421]">
                Remaining to Pay via QRIS
              </span>
              <span className="font-display text-[20px] font-extrabold text-[#302421]">
                {formatRupiah(remaining)}
              </span>
            </div>

            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-[10px] bg-[#F0FDF4] px-2.5 py-1 text-[11.5px] font-semibold text-[#15803D]">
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

        {/* Right Column: Actions */}
        <div className="space-y-3 @3xl:col-span-5">
          {isDeclined ? (
            <div className="space-y-3 rounded-[20px] border border-[#D97706] bg-[#FEF3C7] p-4 text-[13px] text-[#78350F]">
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
                className="flex h-11 w-full items-center justify-center rounded-[12px] bg-[#302421] font-display text-[13.5px] font-bold text-white"
              >
                Open Tech Report (12) →
              </button>
              <button
                type="button"
                onClick={reopenQuoteDemo}
                className="w-full text-center text-[12px] font-bold underline text-[#991B1B]"
              >
                Reopen Quote (Demo)
              </button>
            </div>
          ) : isApproved ? (
            <div className="space-y-3 rounded-[20px] border border-[#16A34A] bg-[#F0FDF4] p-4 text-[13px] text-[#15803D]">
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
                className="flex h-11 w-full items-center justify-center rounded-[12px] bg-[#E63E32] font-display text-[14px] font-bold text-white shadow-cta"
              >
                Go to Repair Completion →
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
              <button
                type="button"
                onClick={() => {
                  approveQuote();
                  router.push("/bookings/complete");
                }}
                className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
              >
                <ShieldCheck
                  size={17}
                  strokeWidth={1.75}
                  className="shrink-0"
                />
                <span>Approve &amp; Pay {formatRupiah(remaining)}</span>
              </button>

              <button
                type="button"
                onClick={declineQuote}
                className="flex h-[46px] w-full items-center justify-center rounded-[14px] border border-[#302421] bg-white font-display text-[14px] font-bold text-[#302421] hover:bg-[#FFF1EC]"
              >
                Decline Quote
              </button>

              <p className="pt-1 text-center text-[12px] text-[#7A6A65]">
                Declining requires an inspection report from the tech.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
