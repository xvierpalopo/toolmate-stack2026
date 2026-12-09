"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Lock,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { SwipeToConfirm } from "@/components/SwipeToConfirm";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

export default function TechInspectionReportPage() {
  const {
    activeBookingId,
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

  async function handleConfirmHandoverRelease() {
    if (submitting) return;
    if (!photoUrl.trim()) {
      setErrorMsg("Attach an on-site fault photo before releasing Rp 35,000.");
      return;
    }
    if (!rootCause.trim()) {
      setErrorMsg("Describe the root cause found during inspection.");
      return;
    }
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await handleConfirmHandoverRelease();
  }

  const isCompleted =
    inspectionReport.submitted || bookingStage === "handover_completed";
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28">
      {/* Top Row */}
      <div className="flex items-center gap-3">
        <Link
          href="/tech/jobs"
          aria-label="Back to jobs"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="text-left">
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[var(--text-primary)]">
            Diagnostic Handover Report
          </h1>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Inspection Protection &amp; Carry-Forward Report · #{shortOrderId}
          </p>
        </div>
      </div>

      {/* Diagnostic Handover Status Pill Bar */}
      <div className="mt-3.5 space-y-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11.5px] font-bold ${
            isCompleted
              ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
              : "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
          }`}
        >
          <ShieldCheck size={13} strokeWidth={1.9} className="shrink-0" />
          <span>
            {isCompleted
              ? "Quote Declined · Inspection Protection & Carry-Forward Complete"
              : "Quote Declined · Inspection Protection & Carry-Forward Required"}
          </span>
        </span>
        <p className="text-left text-[11.5px] leading-snug text-[var(--text-secondary)]">
          Proves on-site inspection so the Rp 35,000 fee is fair and gives the
          homeowner portable findings to bring to another technician.
        </p>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* 1. On-Site Fault Photo */}
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
              1. On-Site Fault Photo
            </h2>
            <span className="text-[11.5px] font-semibold text-[var(--success-fg)]">
              Required Proof
            </span>
          </div>

          {photoUrl ? (
            <div className="relative h-56 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-header)]">
              <img
                src={photoUrl}
                alt="Inspected AC component photo"
                className="h-full w-full object-cover"
              />
              <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-xl bg-[var(--bg-header)] px-2.5 text-[11.5px] font-bold text-white">
                <CheckCircle2
                  size={13}
                  strokeWidth={1.85}
                  className="shrink-0 text-[var(--success-fg)]"
                />
                <span>Fault photo verified</span>
              </span>
            </div>
          ) : (
            <div className="flex h-56 w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--accent-primary)] bg-[var(--accent-tint)] p-4 text-center">
              <Camera size={24} strokeWidth={1.65} className="text-[var(--accent-primary)]" />
              <div className="mt-2 text-[13px] font-bold text-[var(--text-primary)]">
                No component photo attached
              </div>
              <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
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
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Camera size={14} strokeWidth={1.75} />
              <span>{photoUrl ? "Replace Photo" : "Upload Photo"}</span>
            </button>

            {photoUrl ? (
              <button
                type="button"
                onClick={() => setPhotoUrl("")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] font-semibold text-[var(--danger-fg)] transition-colors hover:bg-[var(--bg-subtle)]"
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
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span>Use Sample Photo</span>
              </button>
            )}
          </div>
        </section>

        {/* 2. Diagnostic Findings */}
        <div className="space-y-3.5">
          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
          >
            <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
              2. Diagnostic Findings
            </h2>

            <div>
              <label
                htmlFor="root-cause-input"
                className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase"
              >
                ROOT CAUSE
              </label>
              <textarea
                id="root-cause-input"
                rows={3}
                value={rootCause}
                onChange={(e) => {
                  setRootCause(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Describe the primary issue found during inspection..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="parts-summary-input"
                className="block text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase"
              >
                REQUIRED PARTS &amp; ACTION
              </label>
              <textarea
                id="parts-summary-input"
                rows={2}
                value={partsSummary}
                onChange={(e) => {
                  setPartsSummary(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="List recommended repair steps or spare parts..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] font-semibold text-[var(--danger-title)]">
                <AlertTriangle
                  size={15}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            {isCompleted ? (
              <div className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[var(--success-fg)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={16} strokeWidth={1.85} />
                    <span>Inspection Payout Unlocked</span>
                  </span>
                  <span>
                    {formatRupiah(Math.max(pendingPayout, 35000))}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-primary)]">
                  Report attached to the homeowner&apos;s order brief.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-[12px] text-[var(--success-fg)]">
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock size={13} strokeWidth={1.9} />
                      <span>Inspection Payout Unlocked on Submit</span>
                    </span>
                    <span>Rp 35,000</span>
                  </div>
                </div>
                {submitting ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3">
                    <ToolParadeLoader
                      size="sm"
                      label="Verifying report & releasing Rp 35,000..."
                    />
                  </div>
                ) : (
                  <SwipeToConfirm
                    label="Swipe to Release Rp 35,000"
                    submittingLabel="Verifying & releasing Rp 35,000..."
                    fallbackButtonLabel="Or tap to submit report & release Rp 35,000"
                    disabled={submitting}
                    submitting={submitting}
                    onConfirm={handleConfirmHandoverRelease}
                  />
                )}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
