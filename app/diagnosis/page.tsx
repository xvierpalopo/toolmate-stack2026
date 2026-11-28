"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

const TRADE_LABELS = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

export default function DiagnosisPage() {
  const { triageInput, triageResult } = useDemoApp();
  const hasSafetyAlert = Boolean(triageResult.safety_alert);
  const thumbUrl = triageInput.photoUrl || "/demo/ac-leaking.jpg";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8 md:px-6 md:pt-8">
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/scan"
          aria-label="Back to issue scan"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center rounded-lg border border-[#E6E1DE] bg-white px-2.5 text-center text-[11.5px] font-bold text-[#6B625E]">
          Step 2 of 2 · Handy Triage
        </span>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[#302421]">
        Safety &amp; Job Brief
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Left Column: Safety Banner & Issue Summary */}
        <div className="space-y-3.5 md:col-span-7">
          {hasSafetyAlert ? (
            <section className="rounded-xl border border-[#B91C1C] bg-[#FEF3C7] p-4 text-left">
              <div className="flex items-start gap-3">
                <HandyMascot pose="panic" size={60} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 rounded-md border border-[#B91C1C] bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#B91C1C]">
                    <AlertTriangle size={12} strokeWidth={1.75} />
                    <span>Safety Warning</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold leading-[1.45] text-[#302421]">
                    {triageResult.safety_alert}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <section className="rounded-xl border border-[#15803D] bg-[#F0FDF4] p-4 text-left">
              <div className="flex items-start gap-3">
                <HandyMascot pose="happy" size={60} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 rounded-md border border-[#15803D] bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#15803D]">
                    <CheckCircle2 size={12} strokeWidth={1.75} />
                    <span>Safe to Inspect</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-medium leading-[1.45] text-[#302421]">
                    No immediate electrical or flood hazard detected. Ready to
                    schedule a verified technician.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Attached Job Brief */}
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-start gap-3">
              <img
                src={thumbUrl}
                alt="Submitted issue photo"
                className="h-20 w-20 shrink-0 rounded-xl border border-[#E6E1DE] object-cover"
              />
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2 py-0.5 text-[11px] font-bold text-[#302421]">
                  {TRADE_LABELS[triageResult.trade_category] || "Home Repair"}
                </span>
                <h2 className="mt-1 font-display text-[15.5px] font-extrabold text-[#302421]">
                  {triageResult.issue_summary}
                </h2>
                <p className="mt-1 text-[12.5px] leading-[1.45] text-[#6B625E]">
                  {triageResult.job_brief}
                </p>
              </div>
            </div>

            {triageResult.symptom_checklist.length > 0 && (
              <div className="mt-3.5 border-t border-[#EFECE9] pt-3">
                <div className="text-[11.5px] font-bold text-[#6B625E]">
                  Detected Symptoms
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {triageResult.symptom_checklist.map((sym) => (
                    <span
                      key={sym}
                      className="rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2.5 py-1 text-[11.5px] font-semibold text-[#302421]"
                    >
                      {sym}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Reference Price & Action CTA */}
        <div className="space-y-3.5 md:col-span-5">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#6B625E]">
              <Wallet size={15} strokeWidth={1.65} className="text-[#E63E32]" />
              <span>Estimated Repair Reference</span>
            </div>
            <div className="mt-1.5 font-display text-[20px] font-extrabold text-[#302421]">
              {formatRupiah(triageResult.estimated_price_min)} –{" "}
              {formatRupiah(triageResult.estimated_price_max)}
            </div>
            <p className="mt-1 text-[12px] text-[#6B625E]">
              Actual parts &amp; labor are locked in an itemized quote before
              work begins.
            </p>

            <div className="mt-3.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="font-semibold text-[#6B625E]">
                  On-site Inspection Fee
                </span>
                <span className="font-bold text-[#302421]">Rp 35,000</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#15803D]">
                <ShieldCheck size={13} strokeWidth={1.75} className="shrink-0" />
                <span>Deducted from total if you approve the quote</span>
              </div>
            </div>
          </section>

          <Link
            href={`/technicians?category=${triageResult.trade_category}`}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Find Verified Technicians
          </Link>

          <Link
            href="/scan"
            className="flex h-10 w-full items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 text-center text-[13px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
          >
            Edit Issue Details
          </Link>
        </div>
      </div>
    </div>
  );
}
