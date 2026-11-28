"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronLeft,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

const CATEGORY_LABEL: Record<string, string> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

export default function DiagnosisPage() {
  const { triageInput, triageResult } = useDemoApp();
  const categoryName =
    CATEGORY_LABEL[triageResult.trade_category] || "AC Repair";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/scan"
          aria-label="Back to scan"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div>
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[24px]">
            Handy Diagnosis
          </h1>
          <p className="text-[12px] text-[#7A6A65]">
            {triageResult.symptom_checklist.length} symptoms confirmed
          </p>
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Safety Alert + Pre-Visit Job Brief */}
        <div className="space-y-3.5 @3xl:col-span-7">
          {triageResult.safety_alert ? (
            <section className="flex items-center gap-2 rounded-[18px] border-[1.5px] border-[#B91C1C] bg-[#FEF3C7] p-4 shadow-safety">
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-[#D97706]"
                  />
                  <h2 className="font-display text-[14.5px] font-extrabold leading-tight text-[#991B1B]">
                    Safety Alert: Electrical Hazard Detected
                  </h2>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-snug text-[#7C2D12]">
                  {triageResult.safety_alert}
                </p>
              </div>
              <HandyMascot pose="panic" size={86} panicShake />
            </section>
          ) : (
            <section className="flex items-center gap-3 rounded-[18px] border border-[#16A34A] bg-[#F0FDF4] p-4">
              <div className="flex-1">
                <h2 className="font-display text-[14.5px] font-bold text-[#15803D]">
                  Safety Check Passed
                </h2>
                <p className="mt-1 text-[12.5px] text-[#166534]">
                  No immediate electrical hazard detected. Ready to match a verified technician.
                </p>
              </div>
              <HandyMascot pose="thumbsup" size={76} />
            </section>
          )}

          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#302421]">
                <ClipboardList
                  size={15}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#E63E32]"
                />
                Pre-Visit Job Brief
              </span>
              <span className="font-medium text-[#7A6A65]">#TM-2026-084</span>
            </div>

            <div className="mt-3 flex gap-3">
              <div className="h-[74px] w-[74px] shrink-0 overflow-hidden rounded-[14px] bg-[#EFE6DF]">
                <img
                  src={triageInput.photoUrl || "/demo/ac-leak.svg"}
                  alt="Issue thumbnail"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-[8px] bg-[#F3ECE9] px-2 py-0.5 text-[11px] font-semibold text-[#302421]">
                    {categoryName}
                  </span>
                  <span className="rounded-[8px] bg-[#FFD5CF] px-2 py-0.5 text-[11px] font-bold text-[#E63E32]">
                    High Priority
                  </span>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-snug text-[#302421]">
                  {triageResult.job_brief}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#16A34A] bg-[#F0FDF4] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#15803D]">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white">
                <Check size={10} strokeWidth={1.65} />
              </span>
              <span>Auto-attached to technician dispatch</span>
            </div>
          </section>
        </div>

        {/* Right Column: Reference Price + CTA */}
        <div className="flex flex-col space-y-3.5 @3xl:col-span-5">
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <p className="text-[12px] font-semibold text-[#7A6A65]">
              Reference Price Estimate
            </p>
            <p className="mt-1 font-display text-[24px] font-extrabold tracking-tight text-[#302421]">
              {formatRupiah(triageResult.estimated_price_min)} –{" "}
              {formatRupiah(triageResult.estimated_price_max)}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#7A6A65]">
              Depok area estimate
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-[12px] bg-[#FFF8F5] px-3 py-2.5 text-[12.5px] font-semibold text-[#302421]">
              <ShieldCheck
                size={15}
                strokeWidth={1.75}
                className="shrink-0 text-[#16A34A]"
              />
              <span>Inspection fee: Rp 35,000 (deducted if quote approved)</span>
            </div>
          </section>

          <Link
            href={`/technicians?category=${triageResult.trade_category}`}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
          >
            <span>
              Find Verified {categoryName.replace(" Repair", "")} Technicians
            </span>
            <ArrowRight size={17} strokeWidth={1.75} className="shrink-0" />
          </Link>

          <Link
            href="/scan"
            className="pb-2 text-center text-[13px] font-bold text-[#E63E32]"
          >
            Edit Symptoms
          </Link>
        </div>
      </div>
    </div>
  );
}
