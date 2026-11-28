"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  HelpCircle,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

const PRAISE_OPTIONS = ["Transparent Price", "On Time", "Clean Work"];

export default function CompletionReviewPage() {
  const {
    selectedTechName,
    quoteItems,
    completionStatus,
    issueReport,
    reviewSubmitted,
    reviewRating,
    reviewTags,
    reviewComment,
    confirmRepairComplete,
    submitIssueReport,
    withdrawIssueReport,
    submitVerifiedReview,
  } = useDemoApp();

  const [rating, setRating] = useState(reviewRating);
  const [tags, setTags] = useState<string[]>(reviewTags);
  const [comment, setComment] = useState(reviewComment);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);

  const totalPaid = quoteItems.reduce((sum, i) => sum + i.amount, 0);
  const repairPortion = Math.max(0, totalPaid - 35000);

  function toggleTag(tag: string) {
    if (reviewSubmitted) return;
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleSubmitReview() {
    if (reviewSubmitted) return;
    if (rating < 1) {
      setReviewError("Please select at least 1 star.");
      return;
    }
    if (!comment.trim()) {
      setReviewError("Please write a short review note.");
      return;
    }
    setReviewError(null);
    submitVerifiedReview(rating, tags, comment);
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/home"
          aria-label="Back to home"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[20px] font-extrabold text-[#302421] @3xl:text-[24px]">
          Repair Completed
        </h1>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Completion Proof + Exclusive Escrow Status */}
        <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card @3xl:col-span-6">
          <div className="relative h-[96px] w-full overflow-hidden rounded-[14px] bg-[#EFE6DF] @3xl:h-[136px]">
            <img
              src="/demo/ac-done.svg"
              alt="Completed AC repair"
              className="h-full w-full object-cover"
            />
            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-[10px] bg-[#302421]/90 px-2.5 py-1 text-[11px] font-semibold text-white">
              <CheckCircle2
                size={11}
                strokeWidth={1.65}
                className="shrink-0 text-[#4ADE80]"
              />
              Proof of completion • 12:46
            </span>
          </div>

          <p className="mt-3 text-[13.5px] font-bold text-[#302421]">
            {selectedTechName} marked the AC repair as complete.
          </p>

          <div className="mt-2.5 space-y-2 rounded-[12px] bg-[#FFF8F5] p-3 text-[12px]">
            <div className="flex items-start gap-2 text-[#302421]">
              <ShieldCheck
                size={15}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-[#16A34A]"
              />
              <span>
                Total Paid: {formatRupiah(totalPaid)} (Inspection Rp 35k + Repair{" "}
                {formatRupiah(repairPortion)})
              </span>
            </div>
            <div className="flex items-start gap-2 text-[#7A6A65]">
              <Clock size={14} strokeWidth={1.65} className="mt-0.5 shrink-0" />
              <span>
                Auto-releases to technician in 48 hours if no issue is reported.
              </span>
            </div>
          </div>

          {/* Mutually Exclusive Completion State Machine */}
          {completionStatus === "completed" && (
            <div className="mt-3 space-y-2.5">
              <div className="flex h-[48px] items-center justify-center gap-2 rounded-[14px] border border-[#16A34A] bg-[#F0FDF4] px-3 font-display text-[13.5px] font-bold text-[#15803D]">
                <CheckCircle2
                  size={17}
                  strokeWidth={1.75}
                  className="shrink-0"
                />
                <span>Payment Released to {selectedTechName}</span>
              </div>

              <button
                type="button"
                onClick={() => setHelpModalOpen(true)}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#EFE3DE] bg-[#FFF8F5] text-[12.5px] font-semibold text-[#7A6A65] hover:border-[#302421] hover:text-[#302421]"
              >
                <HelpCircle size={14} strokeWidth={1.65} className="shrink-0" />
                <span>Need Help?</span>
              </button>
            </div>
          )}

          {completionStatus === "disputed" && (
            <div className="mt-3 space-y-2.5 rounded-[16px] border border-[#D97706] bg-[#FEF3C7] p-3.5 text-[#78350F]">
              <div className="flex items-center gap-2 font-display text-[13.5px] font-extrabold text-[#991B1B]">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#D97706]"
                />
                <span>Payout Paused — Issue Under Review</span>
              </div>

              {issueReport && (
                <div className="rounded-[12px] bg-white/80 p-2.5 text-[12px] text-[#302421]">
                  <div className="font-bold text-[#991B1B]">
                    {issueReport.category}
                  </div>
                  <p className="mt-0.5 text-[#5B4A45]">
                    {issueReport.description}
                  </p>
                  {issueReport.photoUrl && (
                    <img
                      src={issueReport.photoUrl}
                      alt="Reported issue evidence"
                      className="mt-2 h-14 w-14 rounded-[8px] object-cover"
                    />
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={withdrawIssueReport}
                className="flex h-10 w-full items-center justify-center rounded-[12px] border border-[#302421] bg-white font-display text-[12.5px] font-bold text-[#302421] hover:bg-[#FFF8F5]"
              >
                Withdraw Report
              </button>
            </div>
          )}

          {completionStatus === "pending_confirm" && (
            <div className="mt-3 space-y-2.5">
              <button
                type="button"
                onClick={confirmRepairComplete}
                className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
              >
                <Check size={17} strokeWidth={1.75} className="shrink-0" />
                <span>Confirm Repair Complete</span>
              </button>

              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="w-full py-1 text-center text-[12.5px] font-bold text-[#B91C1C] hover:underline"
              >
                Report an Issue
              </button>
            </div>
          )}
        </section>

        {/* Right Column: Closed-Loop Verified Review */}
        <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card @3xl:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-bold text-[#302421]">
              Rate Your Technician
            </h2>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-[7px] bg-[#16A34A] px-2 py-0.5 text-[10.5px] font-bold text-white">
              <CheckCircle2
                size={10}
                strokeWidth={1.65}
                className="shrink-0"
              />
              Verified Booking
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={reviewSubmitted}
                  aria-label={`Rate ${n} stars`}
                  onClick={() => {
                    setRating(n);
                    if (reviewError) setReviewError(null);
                  }}
                  className="p-0.5 disabled:cursor-default"
                >
                  <Star
                    size={22}
                    strokeWidth={1.75}
                    className={
                      n <= rating
                        ? "fill-[#F59E0B] text-[#F59E0B]"
                        : "text-[#D6CCC8]"
                    }
                  />
                </button>
              ))}
            </div>
            <span className="text-[12.5px] font-semibold text-[#7A6A65]">
              {rating.toFixed(1)} • {rating >= 5 ? "Excellent" : "Good"}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {PRAISE_OPTIONS.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  disabled={reviewSubmitted}
                  onClick={() => toggleTag(tag)}
                  className={`rounded-[14px] border px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                    active
                      ? "border-[#E63E32] bg-[#FFD5CF] text-[#E63E32]"
                      : "border-[#EFE3DE] bg-white text-[#7A6A65]"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            disabled={reviewSubmitted}
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              if (reviewError) setReviewError(null);
            }}
            placeholder="Share how the repair went..."
            className="mt-3 h-[44px] w-full rounded-[12px] border border-[#EFE3DE] bg-[#FFF8F5] px-3 text-[12.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none disabled:opacity-75"
          />

          {reviewError && (
            <p className="mt-1.5 text-[12px] font-semibold text-[#B91C1C]">
              {reviewError}
            </p>
          )}

          <button
            type="button"
            disabled={reviewSubmitted}
            onClick={handleSubmitReview}
            className={`mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] font-display text-[14px] font-bold transition-colors ${
              reviewSubmitted
                ? "border border-[#16A34A] bg-[#F0FDF4] text-[#15803D] cursor-default"
                : "bg-[#302421] text-white hover:opacity-95"
            }`}
          >
            {reviewSubmitted && (
              <CheckCircle2
                size={16}
                strokeWidth={1.75}
                className="shrink-0"
              />
            )}
            <span>
              {reviewSubmitted ? "Verified Review Submitted" : "Submit Review"}
            </span>
          </button>
        </section>
      </div>

      {/* Report Issue Modal */}
      <ReportIssueModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSubmit={(payload) => submitIssueReport(payload)}
      />

      {/* Post-Release Neutral Support Modal */}
      {helpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#302421]/45 p-0 @3xl:items-center @3xl:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-[24px] bg-white p-5 shadow-card animate-sheet-up @3xl:rounded-[24px]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[17px] font-bold text-[#302421]">
                ToolMate Support
              </h3>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3ECE9]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#7A6A65]">
              Payment for order #TM-2026-084 has already been released to{" "}
              {selectedTechName}. If you need post-service warranty support within
              7 days, contact ToolMate Depok Support at help@toolmate.id.
            </p>
            <button
              type="button"
              onClick={() => setHelpModalOpen(false)}
              className="mt-4 flex h-11 w-full items-center justify-center rounded-[14px] bg-[#E63E32] font-display text-[14px] font-bold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
