"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

export default function TechInspectionReportPage() {
  const {
    inspectionReport,
    submitInspectionReport,
    pendingPayout,
    bookingStage,
    refreshBookings,
  } = useDemoApp();

  const fileRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [photoUrl, setPhotoUrl] = useState(
    () => inspectionReport.photoUrl || "/demo/ac-component.jpg"
  );
  const [rootCause, setRootCause] = useState(
    () => inspectionReport.rootCause
  );
  const [partsSummary, setPartsSummary] = useState(
    () => inspectionReport.partsSummary
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void refreshBookings("technician");
  }, [refreshBookings]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    blobUrlRef.current = nextUrl;
    setPhotoUrl(nextUrl);
    setErrorMsg(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await submitInspectionReport({
      photoUrl: photoUrl.startsWith("blob:") ? "/demo/ac-component.jpg" : photoUrl,
      rootCause: rootCause.trim(),
      partsSummary: partsSummary.trim(),
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to submit inspection handover report.");
    }
  }

  const isCompleted =
    inspectionReport.submitted || bookingStage === "handover_completed";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8 md:px-6 md:pt-8">
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/tech/jobs"
          aria-label="Back to jobs"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-2.5 text-[11.5px] font-bold text-[#15803D]">
          <ShieldCheck size={13} strokeWidth={1.75} />
          <span>Fee Claim Verified</span>
        </span>
      </div>

      <div className="mt-3 text-left">
        <h1 className="font-display text-[22px] font-extrabold text-[#302421]">
          Verified Inspection Report
        </h1>
        <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
          Attach photo &amp; root cause findings to release your{" "}
          {formatRupiah(35000)} inspection fee.
        </p>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Left Column: Component Inspection Photo */}
        <section className="space-y-3 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left md:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[14.5px] font-extrabold text-[#302421]">
              On-Site Component Photo
            </h2>
            <span className="text-[11.5px] font-semibold text-[#15803D]">
              Required Proof
            </span>
          </div>

          {photoUrl ? (
            <div className="relative h-56 w-full overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#302421]">
              <img
                src={photoUrl}
                alt="Inspected AC component photo"
                className="h-full w-full object-cover"
              />
              <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#302421] px-2.5 text-[11.5px] font-bold text-white">
                <CheckCircle2
                  size={13}
                  strokeWidth={1.85}
                  className="shrink-0 text-[#15803D]"
                />
                <span>1 Photo Uploaded</span>
              </span>
            </div>
          ) : (
            <div className="flex h-56 w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#B91C1C] bg-[#FEF2F2] p-4 text-center">
              <Camera size={24} strokeWidth={1.65} className="text-[#B91C1C]" />
              <div className="mt-2 text-[13px] font-bold text-[#991B1B]">
                No component photo attached
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#6B625E]">
                Required before releasing Rp 35,000 fee.
              </p>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoSelect}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12.5px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
            >
              <Camera size={14} strokeWidth={1.75} />
              <span>{photoUrl ? "Replace Photo" : "Upload Photo"}</span>
            </button>

            {photoUrl ? (
              <button
                type="button"
                onClick={() => setPhotoUrl("")}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12.5px] font-semibold text-[#B91C1C] transition-colors hover:bg-[#FAF8F7]"
              >
                <Trash2 size={14} strokeWidth={1.75} />
                <span>Remove Photo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPhotoUrl("/demo/ac-component.jpg");
                  setErrorMsg(null);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12.5px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
              >
                <span>Use Sample Photo</span>
              </button>
            )}
          </div>
        </section>

        {/* Right Column: Diagnosis Form */}
        <div className="space-y-3.5 md:col-span-6">
          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-3.5 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left"
          >
            <div>
              <label
                htmlFor="root-cause-input"
                className="block text-[12.5px] font-bold text-[#302421]"
              >
                Root Cause Found (min 10 chars)
              </label>
              <textarea
                id="root-cause-input"
                rows={3}
                value={rootCause}
                onChange={(e) => {
                  setRootCause(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="mt-1.5 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-[13px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="parts-summary-input"
                className="block text-[12.5px] font-bold text-[#302421]"
              >
                Recommended Repair &amp; Parts
              </label>
              <textarea
                id="parts-summary-input"
                rows={2}
                value={partsSummary}
                onChange={(e) => {
                  setPartsSummary(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="mt-1.5 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-[13px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-[12px] font-semibold text-[#991B1B]">
                <AlertTriangle
                  size={15}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            {isCompleted ? (
              <div className="rounded-xl border border-[#15803D] bg-[#F0FDF4] p-3.5">
                <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#15803D]">
                  <CheckCircle2 size={16} strokeWidth={1.75} />
                  <span>
                    Rp 35,000 Released to Payout Balance (
                    {formatRupiah(Math.max(pendingPayout, 35000))})
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[#302421]">
                  Report attached to Rani&apos;s order brief cleanly.
                </p>
              </div>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
              >
                {submitting
                  ? "Verifying & Releasing Fee..."
                  : "Submit Report & Claim Rp 35,000"}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
