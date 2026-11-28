"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

const PRAISE_CHIPS = [
  "Transparent Price",
  "On Time",
  "Clean Work",
  "Friendly",
  "Clear Explanation",
];

const QUICK_FAQS = [
  {
    q: "What happens after I confirm repair complete?",
    a: "Remaining repair funds in escrow are released immediately to your verified technician.",
  },
  {
    q: "What if the leak returns before escrow auto-releases?",
    a: "Tap Report an Issue before 48 hours end to pause the payout and attach proof for review.",
  },
];

export default function BookingCompletePage() {
  const router = useRouter();
  const {
    activeBookingId,
    selectedTechName,
    selectedTechSpecialty,
    quoteItems,
    serverTotalQuote,
    bookingStage,
    completionStatus,
    completionPhotoUrl,
    issueReport,
    confirmRepairComplete,
    submitIssueReport,
    withdrawIssueReport,
    reviewSubmitted,
    reviewRating,
    reviewComment,
    reviewTags,
    submitVerifiedReview,
    setQuickChatOpen,
    setActiveRole,
    refreshBookings,
  } = useDemoApp();

  const [issueOpen, setIssueOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(reviewRating || 5);
  const [selectedTags, setSelectedTags] = useState<string[]>(
    reviewTags.length > 0 ? reviewTags : ["Transparent Price", "On Time"]
  );
  const [note, setNote] = useState<string>(reviewComment || "");

  useEffect(() => {
    void refreshBookings("homeowner");
  }, [refreshBookings]);

  const totalPaid =
    serverTotalQuote ??
    Math.max(
      quoteItems.reduce((sum, i) => sum + i.amount, 0),
      185000
    );

  const isInProgress = bookingStage === "in_progress";
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitVerifiedReview(rating, selectedTags, note);
  }

  async function handleConfirmComplete() {
    if (confirming) return;
    setConfirming(true);
    setErrorMsg(null);
    const res = await confirmRepairComplete();
    setConfirming(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to confirm repair completion.");
    }
  }

  const statusPill = isInProgress
    ? {
        text: "Repair in Progress",
        cls: "border-[#D97706] bg-[#FEF3C7] text-[#B45309]",
      }
    : completionStatus === "completed"
      ? {
          text: "Completed · Escrow Released",
          cls: "border-[#15803D] bg-[#F0FDF4] text-[#15803D]",
        }
      : completionStatus === "disputed"
        ? {
            text: "Payout Paused · Under Review",
            cls: "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]",
          }
        : {
            text: "Pending Confirmation",
            cls: "border-[#D97706] bg-[#FEF3C7] text-[#B45309]",
          };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8 md:px-6 md:pt-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/bookings/quote"
          aria-label="Back to quote review"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span
          className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-center text-[11.5px] font-bold ${statusPill.cls}`}
        >
          <ShieldCheck size={13} strokeWidth={1.75} className="shrink-0" />
          <span>{statusPill.text}</span>
        </span>
      </div>

      <div className="mt-3 text-left">
        <h1 className="font-display text-[22px] font-extrabold text-[#302421]">
          Completion &amp; Review
        </h1>
        <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
          Order #{shortOrderId} · {selectedTechName} ({selectedTechSpecialty})
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Left Column: Completion Proof & Escrow Release */}
        <div className="space-y-3.5 md:col-span-6">
          {/* Proof of Completion Photo Card */}
          <section className="overflow-hidden rounded-xl border border-[#E6E1DE] bg-white">
            <div className="relative h-52 w-full bg-[#302421]">
              <img
                src={completionPhotoUrl || "/demo/ac-fixed.jpg"}
                alt="Completed AC repair proof"
                className="h-full w-full object-cover"
              />
              <div className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#302421] px-2.5 text-[11.5px] font-bold text-white">
                <CheckCircle2
                  size={13}
                  strokeWidth={1.85}
                  className="shrink-0 text-[#15803D]"
                />
                <span>
                  {isInProgress
                    ? "Repair in progress"
                    : "Proof of completion uploaded"}
                </span>
              </div>
              <div className="absolute right-3 bottom-3 inline-flex h-7 items-center gap-1 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-2.5 text-[11px] font-bold text-[#15803D]">
                <BadgeCheck size={13} strokeWidth={1.75} />
                <span>Dry &amp; Tested</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-left">
              <div>
                <div className="text-[13px] font-bold text-[#302421]">
                  Drain flushed &amp; repaired cleanly
                </div>
                <div className="text-[11.5px] text-[#6B625E]">
                  Escrow stays protected until confirmation
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[10px] border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <HelpCircle size={14} strokeWidth={1.65} />
                <span>Need Help?</span>
              </button>
            </div>
          </section>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-left text-[12px] font-semibold text-[#991B1B]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Escrow Status & Actions */}
          {isInProgress ? (
            <section className="rounded-xl border border-[#D97706] bg-[#FEF3C7] p-4 text-left">
              <div className="font-display text-[14.5px] font-extrabold text-[#302421]">
                Waiting for {selectedTechName} to Mark Complete
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[#6B625E]">
                Remaining balance ({formatRupiah(totalPaid)}) is held in Escrow
                while work finishes. Switch to Technician view to upload
                completion proof and mark this repair complete.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveRole("technician");
                  router.push("/tech/active-job");
                }}
                className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#302421] px-4 font-display text-[13px] font-bold text-white"
              >
                <ArrowLeftRight size={14} strokeWidth={1.75} />
                <span>Act as Technician → Mark Complete</span>
              </button>
            </section>
          ) : completionStatus === "completed" ? (
            <section className="rounded-xl border border-[#15803D] bg-[#F0FDF4] p-4 text-left">
              <div className="flex items-center gap-3">
                <HandyMascot pose="happy" size={56} className="shrink-0" />
                <div>
                  <div className="font-display text-[15px] font-extrabold text-[#15803D]">
                    Escrow Released to {selectedTechName}
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-[1.45] text-[#302421]">
                    {formatRupiah(totalPaid)} released safely after your
                    confirmation. Thank you for booking with ToolMate!
                  </p>
                </div>
              </div>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <Link
                  href="/home"
                  className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[#15803D] bg-white px-4 text-center font-display text-[13px] font-bold text-[#15803D] transition-colors hover:bg-[#FAF8F7]"
                >
                  Back to Home
                </Link>
                <button
                  type="button"
                  onClick={() => setIssueOpen(true)}
                  className="flex h-10 items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-3.5 text-center text-[12.5px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7]"
                >
                  Report an Issue
                </button>
              </div>
            </section>
          ) : completionStatus === "disputed" ? (
            <section className="rounded-xl border border-[#B91C1C] bg-[#FEF3C7] p-4 text-left">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[#B91C1C]"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[14px] font-extrabold text-[#B91C1C]">
                    Payout Paused · Issue Under Review
                  </div>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-[#302421]">
                    <span className="font-bold">{issueReport?.category}:</span>{" "}
                    {issueReport?.description ||
                      "Submitted for ToolMate escrow protection review."}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={withdrawIssueReport}
                  className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[#302421] bg-white px-3 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
                >
                  Withdraw Local Note
                </button>
                <button
                  type="button"
                  onClick={() => setQuickChatOpen(true)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-[#302421] px-3 text-[12px] font-bold text-white"
                >
                  <MessageSquare size={13} strokeWidth={1.75} />
                  <span>Chat Support</span>
                </button>
              </div>
            </section>
          ) : (
            <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[#15803D]"
                />
                <div>
                  <div className="text-[14px] font-bold text-[#302421]">
                    Total paid {formatRupiah(totalPaid)} · held in escrow
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#6B625E]">
                    Auto-releases in 48 hours if no issue is reported.
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  disabled={confirming}
                  onClick={handleConfirmComplete}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  {confirming
                    ? "Releasing Escrow..."
                    : "Confirm Repair Complete"}
                </button>
                <button
                  type="button"
                  onClick={() => setIssueOpen(true)}
                  className="flex h-10 w-full items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 text-center text-[13px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  Report an Issue
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Verified Review */}
        <div className="md:col-span-6">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <h2 className="font-display text-[15px] font-extrabold text-[#302421]">
              Rate {selectedTechName}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#6B625E]">
              Your verified review helps homeowners in Depok pick trusted pros.
            </p>

            {/* Star Rating */}
            <div className="mt-3 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= (reviewSubmitted ? reviewRating : rating);
                return (
                  <button
                    key={star}
                    type="button"
                    disabled={reviewSubmitted}
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E1DE] bg-white transition-colors hover:bg-[#FAF8F7] disabled:cursor-default"
                  >
                    <Star
                      size={18}
                      strokeWidth={1.75}
                      className={
                        active
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-[#E6E1DE]"
                      }
                    />
                  </button>
                );
              })}
              <span className="ml-1 text-[12.5px] font-bold text-[#302421]">
                {reviewSubmitted ? reviewRating : rating}.0 / 5.0
              </span>
            </div>

            {/* Praise Chips */}
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {PRAISE_CHIPS.map((tag) => {
                const activeList = reviewSubmitted ? reviewTags : selectedTags;
                const active = activeList.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    disabled={reviewSubmitted}
                    onClick={() => toggleTag(tag)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                      active
                        ? "border-[#E63E32] bg-[#FEF2F2] text-[#E63E32]"
                        : "border-[#E6E1DE] bg-white text-[#6B625E] hover:bg-[#FAF8F7]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            {reviewSubmitted ? (
              <div className="mt-4 rounded-xl border border-[#15803D] bg-[#F0FDF4] p-3.5 text-left">
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#15803D]">
                  <CheckCircle2 size={15} strokeWidth={1.75} />
                  <span>Verified Review Posted</span>
                </div>
                {reviewComment ? (
                  <p className="mt-1 text-[12.5px] text-[#302421]">
                    &ldquo;{reviewComment}&rdquo;
                  </p>
                ) : (
                  <p className="mt-1 text-[12px] text-[#6B625E]">
                    Rating &amp; highlights saved with your completed order.
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="mt-3.5 space-y-3">
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Share how the repair went (optional)..."
                  className="w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-[13px] text-[#302421] placeholder:text-[#6B625E]/70 focus:border-[#E63E32] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-12 w-full items-center justify-center rounded-xl border border-[#302421] bg-white px-4 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  Submit Review
                </button>
              </form>
            )}
          </section>
        </div>
      </div>

      {/* Report Issue Modal */}
      <ReportIssueModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onSubmit={(payload) => submitIssueReport(payload)}
      />

      {/* Need Help Modal — Locked Vertical Flex Scroll */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-end justify-center bg-[#302421]/60 p-0 sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelpOpen(false);
          }}
        >
          <div className="animate-sheet-up relative z-[70] flex max-h-[85dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[20px] border border-[#E6E1DE] bg-white sm:rounded-2xl">
            {/* Sticky Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#EFECE9] px-5 pt-4 pb-3">
              <div className="text-left">
                <div className="font-display text-[16px] font-extrabold text-[#302421]">
                  Completion Help
                </div>
                <div className="text-[11.5px] text-[#6B625E]">
                  Escrow guarantee &amp; dispute protection
                </div>
              </div>
              <button
                type="button"
                aria-label="Close help dialog"
                onClick={() => setHelpOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-5 py-4 text-left">
              {QUICK_FAQS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5"
                >
                  <div className="text-[13px] font-bold text-[#302421]">
                    {item.q}
                  </div>
                  <p className="mt-1 text-[12px] leading-[1.45] text-[#6B625E]">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>

            {/* Pinned Footer */}
            <div className="shrink-0 space-y-2 border-t border-[#EFECE9] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  setQuickChatOpen(true);
                }}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white"
              >
                <MessageSquare size={16} strokeWidth={1.75} />
                <span>Chat with Handy</span>
              </button>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="flex h-10 w-full items-center justify-center rounded-xl border border-[#E6E1DE] bg-white text-[13px] font-bold text-[#302421] hover:bg-[#FAF8F7]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
