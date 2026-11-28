"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ShieldCheck,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";

export default function TechInspectionReportPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const { homeownerProfile, inspectionReport, submitInspectionReport } =
    useDemoApp();
  const [photoUrl, setPhotoUrl] = useState(inspectionReport.photoUrl);
  const [rootCause, setRootCause] = useState(inspectionReport.rootCause);
  const [partsSummary, setPartsSummary] = useState(
    inspectionReport.partsSummary
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (photoUrl && photoUrl.startsWith("blob:")) {
        URL.revokeObjectURL(photoUrl);
      }
    };
  }, [photoUrl]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoUrl && photoUrl.startsWith("blob:")) {
      URL.revokeObjectURL(photoUrl);
    }
    setPhotoUrl(URL.createObjectURL(file));
  }

  function handleSubmit() {
    if (inspectionReport.submitted) return;
    if (!rootCause.trim() || !partsSummary.trim()) {
      setErrorMsg(
        "Please complete both Root Cause Diagnosis and Required Spare Parts."
      );
      return;
    }
    setErrorMsg(null);
    submitInspectionReport({
      photoUrl,
      rootCause: rootCause.trim(),
      partsSummary: partsSummary.trim(),
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-start gap-3">
        <Link
          href="/tech/jobs"
          aria-label="Back to jobs"
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div>
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[24px]">
            Verified Inspection Report
          </h1>
          <span
            className={`mt-1 inline-flex items-center rounded-[11px] border px-2.5 py-0.5 text-[11px] font-bold ${
              inspectionReport.submitted
                ? "border-[#16A34A] bg-[#F0FDF4] text-[#15803D]"
                : "border-[#D97706] bg-[#FEF3C7] text-[#B45309]"
            }`}
          >
            {inspectionReport.submitted ? "Report Submitted" : "Report Required"}
          </span>
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Context & Handover */}
        <div className="space-y-3 @3xl:col-span-5">
          <section className="flex items-start gap-2.5 rounded-[16px] border border-[#D97706] bg-[#FEF3C7] p-3.5">
            <AlertTriangle
              size={18}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-[#D97706]"
            />
            <p className="text-[12.5px] leading-snug text-[#78350F]">
              Homeowner declined the repair quote. Complete this mandatory report
              to release your Rp 35,000 inspection fee.
            </p>
          </section>

          <section className="flex items-start gap-2.5 rounded-[16px] border border-[#16A34A] bg-[#F0FDF4] p-3.5">
            <ShieldCheck
              size={17}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-[#16A34A]"
            />
            <p className="text-[12.5px] leading-snug text-[#166534]">
              This report attaches to {homeownerProfile.fullName}&apos;s Job Brief for future
              technicians and immediately releases your Rp 35,000 payout.
            </p>
          </section>
        </div>

        {/* Right Column: Mandatory Form */}
        <div className="space-y-3 @3xl:col-span-7">
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-bold text-[#302421]">
                1. Photo of Opened/Damaged Unit *
              </span>
              <span className="font-bold text-[#B91C1C]">* Required</span>
            </div>

            <div className="mt-2 h-[108px] w-full overflow-hidden rounded-[14px] bg-[#2B2220] @3xl:h-[148px]">
              <img
                src={photoUrl || "/demo/ac-inside.svg"}
                alt="Opened indoor AC unit"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="mt-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#F0FDF4] px-2.5 py-1 text-[11.5px] font-semibold text-[#15803D]">
                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#16A34A] text-white">
                  <Check size={9} strokeWidth={1.65} className="shrink-0" />
                </span>
                1 Photo Uploaded
              </span>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="text-[12px] font-bold text-[#E63E32]"
              >
                Replace photo
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="my-3 h-px bg-[#F3E9E5]" />

            <label className="block text-[12px] font-bold text-[#302421]">
              2. Root Cause Diagnosis *
            </label>
            <div className="mt-1.5 rounded-[12px] border border-[#EFE3DE] bg-[#FFF8F5] p-2.5">
              <textarea
                rows={2}
                maxLength={300}
                value={rootCause}
                onChange={(e) => {
                  setRootCause(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="w-full resize-none bg-transparent text-[12.5px] leading-snug text-[#302421] focus:outline-none"
              />
              <div className="mt-1 text-right text-[11px] text-[#A8988F]">
                {rootCause.length} / 300
              </div>
            </div>

            <div className="my-3 h-px bg-[#F3E9E5]" />

            <label className="block text-[12px] font-bold text-[#302421]">
              3. Required Spare Parts &amp; Quoted Price *
            </label>
            <input
              type="text"
              value={partsSummary}
              onChange={(e) => {
                setPartsSummary(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="mt-1.5 w-full rounded-[12px] border border-[#E63E32] bg-[#FFD5CF] px-3 py-2.5 text-[12.5px] font-bold text-[#E63E32] focus:outline-none"
            />

            {errorMsg && (
              <p className="mt-2 text-[12px] font-semibold text-[#B91C1C]">
                {errorMsg}
              </p>
            )}
          </section>

          {inspectionReport.submitted ? (
            <div className="flex h-[52px] items-center justify-center gap-2 rounded-[14px] border border-[#16A34A] bg-[#F0FDF4] font-display text-[14px] font-bold text-[#15803D]">
              <CheckCircle2 size={17} strokeWidth={1.75} className="shrink-0" />
              <span>Report Submitted • Rp 35,000 Released</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[14.5px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
            >
              <CheckCircle2 size={17} strokeWidth={1.75} className="shrink-0" />
              <span>Submit Report &amp; Claim Rp 35,000</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
