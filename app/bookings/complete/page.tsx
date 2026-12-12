"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  MessageSquare,
  ShieldCheck,
  Star,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { AdminMediationBanner } from "@/components/AdminMediationBanner";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { extractBookingHazardFlag } from "@/lib/consultDefaults";
import { VoiceMicButton } from "@/components/VoiceMicButton";
import { SwipeToConfirm } from "@/components/SwipeToConfirm";
import { EscrowAuditTrail } from "@/components/EscrowAuditTrail";
import { RouteStateGuard } from "@/components/RouteStateGuard";
import {
  getRouteMismatchRedirect,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";
import { CompletionProofCard } from "@/components/CompletionProofCard";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";
import {
  canConfirmBookingCompletion,
  isRepairBalancePaid,
  resolveBookingCategory,
  validateReviewSubmission,
} from "@/lib/completionProof";

function inferItemSection(
  section: "parts" | "labor" | undefined,
  label: string
): "parts" | "labor" {
  if (section === "parts" || section === "labor") return section;
  return /part|hose|pipe|breaker|capacitor|freon|valve|seal|gasket|socket|outlet|switch|cable/i.test(
    label
  )
    ? "parts"
    : "labor";
}

const PRAISE_CHIPS = [
  "On time",
  "Clean work",
  "Transparent price",
  "Clear explanation",
];

const QUICK_FAQS = [
  {
    q: "What happens after I confirm repair complete?",
    a: "Your remaining repair payment is released immediately to your verified technician.",
  },
  {
    q: "What if the issue returns before automatic release?",
    a: "Tap Report an Issue before 48 hours end to pause the payout and attach proof for review.",
  },
];

export default function BookingCompletePage() {
  const router = useRouter();
  const {
    authUser,
    activeBookingId,
    activeRole,
    liveBooking,
    isMutating,
    selectedTechName,
    selectedTechSpecialty,
    triageResult,
    triageInput,
    quoteItems,
    serverTotalQuote,
    serverRemainingAmount,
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
    startNewRepair,
    refreshBookings,
  } = useDemoApp();

  const [issueOpen, setIssueOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialChannel, setChatInitialChannel] = useState<
    "order" | "support"
  >("order");
  const [confirming, setConfirming] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  function openChat(channel: "order" | "support" = "order") {
    setChatInitialChannel(channel);
    setChatOpen(true);
  }

  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "homeowner",
    liveBooking?.issue_report?.order_chat
  );
  const chatShortTechName = getChatShortName(selectedTechName, "Pro");

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setIssueOpen(false);
      setHelpOpen(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeRole]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(
    reviewSubmitted ? reviewRating : 0
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(
    reviewSubmitted ? reviewTags : []
  );
  const [note, setNote] = useState<string>(reviewComment || "");
  const reviewTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = reviewTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 140;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${Math.max(72, nextHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [note]);

  useEffect(() => {
    void refreshBookings("homeowner");
  }, [refreshBookings]);

  const fallbackQuoteAmount = liveBooking?.total_quote ?? serverTotalQuote ?? 0;
  const rawSummaryItems =
    liveBooking?.quote_items && liveBooking.quote_items.length > 0
      ? liveBooking.quote_items
      : quoteItems.length > 0
        ? quoteItems
        : fallbackQuoteAmount > 0
          ? [
              {
                id: "summary-repair-total",
                section: "labor" as const,
                label:
                  liveBooking?.service_request?.ai_triage_json?.issue_summary ||
                  triageResult.issue_summary ||
                  "Approved Repair",
                amount: Number(fallbackQuoteAmount),
              },
            ]
          : [];

  const summaryItems = rawSummaryItems.map((item, idx) => ({
    id: item.id || `summary-item-${idx}`,
    section: inferItemSection(item.section, item.label),
    label: item.label,
    amount: Number(item.amount) || 0,
  }));

  const summarySubtotal = summaryItems.reduce(
    (sum, i) => sum + (Number.isFinite(i.amount) ? i.amount : 0),
    0
  );
  const resolvedTotalQuote =
    liveBooking?.total_quote ??
    serverTotalQuote ??
    (summarySubtotal > 0 ? summarySubtotal : 0);
  const totalPaid = Math.max(0, Number(resolvedTotalQuote) || 0);
  const balanceAfterCredit =
    liveBooking?.remaining_amount ??
    serverRemainingAmount ??
    Math.max(0, totalPaid - 35000);

  const category = resolveBookingCategory({
    techCategory: liveBooking?.technician?.trade_category,
    triageCategory:
      liveBooking?.service_request?.ai_triage_json?.trade_category ||
      triageResult.trade_category,
    specialty: liveBooking?.technician?.specialty || selectedTechSpecialty,
  });

  const dbStatus = liveBooking?.status ?? null;
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const mismatch = getRouteMismatchRedirect("/bookings/complete", dbStatus, {
    disputeOrigin: liveBooking?.issue_report?.dispute_origin ?? null,
    issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
    hasHandoverReport,
  });
  const isBookingNonTerminal = Boolean(
    dbStatus &&
      dbStatus !== "COMPLETED" &&
      dbStatus !== "HANDOVER_COMPLETED" &&
      dbStatus !== "REFUNDED" &&
      dbStatus !== "CANCELLED"
  );

  useLiveSync({
    enabled: isBookingNonTerminal && !confirming && !withdrawing,
    intervalMs: 4500,
    onSync: async () => {
      await refreshBookings("homeowner", { silent: true, throwOnError: true });
    },
  });
  const isReadyToConfirm = dbStatus
    ? canConfirmBookingCompletion(dbStatus)
    : bookingStage === "pending_confirmation";
  const isCompleted =
    dbStatus === "COMPLETED" || (!dbStatus && completionStatus === "completed");
  const isDisputed = dbStatus === "DISPUTED";
  const isUnderCs = dbStatus === "UNDER_CS_REVIEW";
  const isRefunded = dbStatus === "REFUNDED";
  const isInProgress =
    dbStatus === "IN_PROGRESS" ||
    (!dbStatus && bookingStage === "in_progress");
  const isQuoteWaiting =
    dbStatus === "QUOTE_SENT" || (!dbStatus && bookingStage === "quote_sent");

  async function handleWithdrawDispute() {
    if (withdrawing || isMutating) return;
    setErrorMsg(null);
    setWithdrawing(true);
    const res = await withdrawIssueReport();
    setWithdrawing(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not withdraw your issue report.");
    }
  }

  const repairBalancePaid = isRepairBalancePaid({
    bookingStatus: dbStatus,
    totalQuote: liveBooking?.total_quote ?? serverTotalQuote,
    remainingAmount: liveBooking?.remaining_amount ?? serverRemainingAmount,
    transactions: liveBooking?.escrow_transactions,
  });

  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-ORDER";

  const proofStatusLabel = isCompleted
    ? "Repair confirmed"
    : isReadyToConfirm
      ? "Proof of completion"
      : isInProgress
        ? "Repair in progress"
        : "Waiting for repair proof";

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingReview || !repairBalancePaid) return;
    const check = validateReviewSubmission({
      rating,
      tags: selectedTags,
      comment: note,
    });
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }
    setSubmittingReview(true);
    setErrorMsg(null);
    const res = await submitVerifiedReview(
      check.rating,
      check.tags,
      check.comment,
      null
    );
    setSubmittingReview(false);
    if (!res.ok) {
      setErrorMsg(
        res.error || "Complete your repair payment before submitting a review."
      );
    }
  }

  async function handleConfirmComplete() {
    if (confirming) return;
    if (!isReadyToConfirm) {
      setErrorMsg(
        "The technician has not uploaded completion proof yet. Check live tracking for the current step."
      );
      return;
    }
    setConfirming(true);
    setErrorMsg(null);
    const res = await confirmRepairComplete();
    setConfirming(false);
    if (!res.ok) {
      setErrorMsg(
        res.code === "INVALID_STATE_TRANSITION"
          ? "This order is not ready for final confirmation yet. Check live tracking first."
          : res.error || "Unable to confirm repair completion."
      );
    }
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-36">
      {/* Top Bar (leaves right clearance for Demo pill) */}
      <div
        className={`flex items-center justify-between gap-2 ${!authUser ? "pr-[84px]" : ""}`}
      >
        <Link
          href="/bookings"
          aria-label="Back to order tracking"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        {activeBookingId &&
          (canOpenOrderChatForStatus(dbStatus) ||
            Boolean(liveBooking?.issue_report?.admin_mediation)) && (
          <button
            type="button"
            data-testid="complete-tech-chat-btn"
            onClick={() => openChat("order")}
            className="tm-tactile inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 text-[12px] font-bold text-[var(--accent-primary)] transition-colors hover:opacity-90"
          >
            <MessageSquare
              size={14}
              strokeWidth={1.85}
              className="shrink-0"
            />
            <span>Chat {chatShortTechName}</span>
            {unreadChatCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1.5 text-[10px] font-extrabold text-white">
                {unreadChatCount}
              </span>
            )}
          </button>
        )}
      </div>

      <div className="mt-3 text-left">
        <h1 className="font-display text-[22px] font-extrabold text-[var(--text-primary)]">
          Completion &amp; Review
        </h1>
        <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
          Order #{shortOrderId} · {selectedTechName} ({selectedTechSpecialty})
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4">
        {/* Completion Proof & Payment Release */}
        <div className="space-y-3.5">
          <AdminMediationBanner
            mediation={liveBooking?.issue_report?.admin_mediation}
            dbStatus={dbStatus}
            role="homeowner"
            onOpenChat={activeBookingId ? () => openChat("support") : undefined}
          />

          <CompletionProofCard
            category={category}
            isInProgress={isInProgress}
            issuePhotoUrl={
              liveBooking?.service_request?.photo_url ||
              triageInput.photoUrl ||
              "/demo/ac-leaking.jpg"
            }
            completionPhotoUrl={
              liveBooking?.completion_photo_url || completionPhotoUrl
            }
            statusLabel={proofStatusLabel}
            onOpenHelp={() => setHelpOpen(true)}
          />

          {/* Itemized Repair Summary (Zero Empty Box) */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                Itemized Repair Summary
              </h2>
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {summaryItems.length} item{summaryItems.length === 1 ? "" : "s"}
              </span>
            </div>

            {summaryItems.length === 0 ? (
              <p className="mt-3 text-[12px] text-[var(--text-secondary)]">
                Itemized breakdown will appear once the repair quote is finalized.
              </p>
            ) : (
            <div className="mt-3 space-y-2 text-[12.5px]">
              {summaryItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                        item.section === "parts"
                          ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                          : "border-[#E63E32]/25 bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      }`}
                    >
                      {item.section === "parts" ? "Parts" : "Labor"}
                    </span>
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {item.label}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold text-[var(--text-primary)]">
                    {formatRupiah(item.amount)}
                  </span>
                </div>
              ))}
            </div>
            )}

            <div className="my-3 h-px bg-[var(--bg-muted)]" />

            <div className="flex items-center justify-between text-[12.5px] font-semibold text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="text-[var(--text-primary)]">{formatRupiah(totalPaid)}</span>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-[12px] font-bold text-[var(--success-fg)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} strokeWidth={2} className="shrink-0" />
                <span>Inspection Fee Credited</span>
              </span>
              <span>-Rp 35,000</span>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                  Total
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Repair balance after inspection credit
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap font-display text-[18px] font-extrabold text-[var(--text-primary)]">
                {formatRupiah(balanceAfterCredit)}
              </span>
            </div>
          </section>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-left text-[12px] font-semibold text-[var(--danger-title)]">
              <AlertTriangle
                size={15}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0"
              />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Payment Protection Status & Actions */}
          {mismatch.mismatch ? (
            <RouteStateGuard
              currentLabel={mismatch.targetLabel}
              targetHref={mismatch.targetHref}
              autoRedirectMs={2000}
            />
          ) : isCompleted ? (
            <section className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-3">
                <HandyMascot pose="happy" size={56} className="shrink-0" />
                <div>
                  <div className="font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                    Payment Released to {selectedTechName} ✓
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-[1.45] text-[var(--text-primary)]">
                    {formatRupiah(totalPaid)} released safely after your
                    confirmation. Thank you for booking with ToolMate!
                  </p>
                </div>
              </div>
              <div className="mt-3.5 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    startNewRepair();
                    router.push("/scan");
                  }}
                  className="tm-tactile flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[13.5px] font-bold text-white"
                >
                  Book a New Repair
                </button>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/home"
                    className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[var(--success-border)] bg-[var(--bg-card)] px-4 text-center font-display text-[13px] font-bold text-[var(--success-fg)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    Back to Home
                  </Link>
                  <button
                    type="button"
                    onClick={() => setQuickChatOpen(true)}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-center text-[12.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <MessageSquare size={13} strokeWidth={1.75} />
                    <span>Need Help? Ask Handy</span>
                  </button>
                </div>
              </div>
            </section>
          ) : isUnderCs ? (
            <section className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] p-4 text-left">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--warning-fg)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[14px] font-extrabold text-[var(--warning-title)]">
                    Under ToolMate Support Review
                  </div>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                    Our support team is mediating this case while your funds remain safely frozen.
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setQuickChatOpen(true)}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[var(--bg-header)] px-3 text-[12.5px] font-bold text-white"
                >
                  <MessageSquare size={13} strokeWidth={1.75} />
                  <span>Chat with Handy Support</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    startNewRepair();
                    router.push("/scan");
                  }}
                  className="flex h-10 w-full items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 font-display text-[12.5px] font-bold text-[var(--text-primary)]"
                >
                  Book a New Repair
                </button>
              </div>
            </section>
          ) : isRefunded ? (
            <section className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                Payment Refunded to Your Account
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                Your held payment has been returned in full. You can book another verified technician anytime.
              </p>
              <Link
                href="/technicians"
                className="mt-3 flex h-10 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[13px] font-bold text-white"
              >
                Find Another Technician
              </Link>
            </section>
          ) : isDisputed ? (
            <section className="rounded-xl border border-[var(--danger-border)] bg-[var(--warning-bg)] p-4 text-left">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--danger-fg)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[14px] font-extrabold text-[var(--danger-fg)]">
                    Payout Paused · Issue Open
                  </div>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-primary)]">
                    <span className="font-bold">{issueReport?.category}:</span>{" "}
                    {issueReport?.description ||
                      "Submitted for ToolMate Payment Protection review."}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={withdrawing || isMutating}
                  onClick={() => void handleWithdrawDispute()}
                  className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                >
                  {withdrawing ? "Restoring..." : "Withdraw Issue Report"}
                </button>
                <button
                  type="button"
                  onClick={() => setQuickChatOpen(true)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--bg-header)] px-3 text-[12px] font-bold text-white"
                >
                  <MessageSquare size={13} strokeWidth={1.75} />
                  <span>Chat Support</span>
                </button>
              </div>
            </section>
          ) : isReadyToConfirm ? (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--success-fg)]"
                />
                <div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)]">
                    Total paid {formatRupiah(totalPaid)} · Protected
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    Payment releases automatically in 48 hours if no issue is
                    reported.
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <SwipeToConfirm
                  label="Swipe to Release Payment"
                  submittingLabel="Releasing protected payment..."
                  fallbackButtonLabel="Or tap to confirm repair complete"
                  disabled={confirming || isMutating}
                  submitting={confirming}
                  onConfirm={handleConfirmComplete}
                />
                <button
                  type="button"
                  data-testid="complete-report-issue-btn"
                  disabled={confirming || isMutating}
                  onClick={() => setIssueOpen(true)}
                  className="tm-tactile flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[13px] font-bold text-[var(--danger-fg)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  <AlertTriangle size={14} strokeWidth={1.9} />
                  <span>Report Issue / Contact Admin</span>
                </button>
              </div>
            </section>
          ) : isInProgress ? (
            <section className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-left">
              <div className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                Waiting for {selectedTechName} to Mark Complete
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                Remaining balance ({formatRupiah(balanceAfterCredit)}) stays held safely
                until repair completion proof is uploaded.
              </p>
              <Link
                href="/bookings"
                className="mt-3 flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                Back to Live Tracking
              </Link>
            </section>
          ) : isQuoteWaiting ? (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                Quote Waiting for Your Approval
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                Approve the itemized quote first before repair completion can be
                confirmed.
              </p>
              <Link
                href="/bookings/quote"
                className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13px] font-bold text-white"
              >
                Review Itemized Quote
              </Link>
            </section>
          ) : (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                Repair Not Ready for Confirmation Yet
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                Your technician needs to accept the booking, send a quote, and
                upload completion proof before payment release unlocks.
              </p>
              <div className="mt-3">
                <Link
                  href="/bookings"
                  className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  Back to Live Tracking
                </Link>
              </div>
            </section>
          )}

          <EscrowAuditTrail transactions={liveBooking?.escrow_transactions} />
        </div>

        {/* Single Unified Verified Review (shown ONLY after COMPLETED) */}
        {isCompleted && (
          <div>
            <section
              data-testid="single-review-card"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
            >
              <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                Rate {selectedTechName}
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                Your verified review helps homeowners near you pick trusted pros.
              </p>

              {!repairBalancePaid ? (
                <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-left">
                  <div className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                    Complete your repair payment first
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                    Reviews unlock after you approve the quote and pay the
                    remaining repair balance.
                  </p>
                  <Link
                    href="/bookings/quote"
                    className="tm-tactile mt-3.5 flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
                  >
                    Go to Quote &amp; Pay
                  </Link>
                </div>
              ) : (
                <div className="mt-4 space-y-5">
                  {/* Interactive 1-5 Star Rating (default 0/5, required >= 1 star) */}
                  <div>
                    <div className="text-[11.5px] font-bold text-[var(--text-secondary)]">
                      Overall Rating *
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Star rating"
                      className="relative z-10 mt-2 flex items-center gap-1.5"
                    >
                      {[1, 2, 3, 4, 5].map((star) => {
                        const currentVal = reviewSubmitted
                          ? reviewRating
                          : rating;
                        const active = star <= currentVal;
                        return (
                          <button
                            key={star}
                            type="button"
                            role="radio"
                            aria-checked={star === currentVal}
                            aria-label={`Rate ${star} out of 5 stars`}
                            disabled={reviewSubmitted}
                            onClick={() => {
                              if (!reviewSubmitted) {
                                setRating(star);
                                if (errorMsg) setErrorMsg(null);
                              }
                            }}
                            className="tm-tactile flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] transition-colors hover:border-[#F59E0B] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:cursor-default"
                          >
                            <Star
                              size={20}
                              strokeWidth={1.75}
                              className={
                                active
                                  ? "fill-[#F59E0B] text-[#F59E0B]"
                                  : "text-[#D6CFCB]"
                              }
                            />
                          </button>
                        );
                      })}
                      <span
                        data-testid="review-rating-display"
                        className="ml-1 text-[12.5px] font-bold text-[var(--text-primary)]"
                      >
                        {reviewSubmitted ? reviewRating : rating} / 5
                      </span>
                    </div>
                  </div>

                  {/* Balanced 2x2 Optional Highlights */}
                  <div>
                    <div className="text-[11.5px] font-bold text-[var(--text-secondary)]">
                      Highlights (Optional)
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2.5">
                      {PRAISE_CHIPS.map((tag) => {
                        const activeList = reviewSubmitted
                          ? reviewTags
                          : selectedTags;
                        const active = activeList.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            disabled={reviewSubmitted}
                            onClick={() => toggleTag(tag)}
                            className={`flex h-10 items-center justify-center rounded-xl border px-3 text-center text-[12px] font-semibold transition-colors ${
                              active
                                ? "border-[var(--accent-primary)] bg-[var(--danger-bg)] text-[var(--accent-primary)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {reviewSubmitted ? (
                    <div
                      data-testid="review-submitted-banner"
                      className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-left"
                    >
                      <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--success-fg)]">
                        <CheckCircle2 size={15} strokeWidth={1.75} />
                        <span>Review Submitted</span>
                      </div>
                      {reviewComment ? (
                        <p className="mt-1 text-[12.5px] text-[var(--text-primary)]">
                          &ldquo;{reviewComment}&rdquo;
                        </p>
                      ) : (
                        <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                          Rating &amp; highlights saved with your completed
                          order.
                        </p>
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={handleReviewSubmit}
                      className="relative z-10 flex flex-col gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="review-comment-input"
                            className="text-[11.5px] font-bold text-[var(--text-secondary)]"
                          >
                            Comment (Optional)
                          </label>
                          <VoiceMicButton
                            value={note}
                            onChange={setNote}
                            ariaLabel="Speak review comment"
                          />
                        </div>
                        <textarea
                          id="review-comment-input"
                          ref={reviewTextareaRef}
                          rows={2}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Share how the repair went (optional)..."
                          className="min-h-[72px] max-h-[140px] w-full resize-none overflow-y-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        data-testid="submit-review-btn"
                        disabled={submittingReview || rating < 1}
                        className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {submittingReview
                          ? "Submitting Review..."
                          : rating < 1
                            ? "Select a Star Rating to Submit"
                            : "Submit Review"}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Persistent Technician Chat */}
      <ProChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={selectedTechName}
        initialChannel={chatInitialChannel}
        bookingStatus={dbStatus}
        hasHazardFlag={Boolean(
          extractBookingHazardFlag(liveBooking?.issue_report)?.flagged
        )}
        readOnly={isCompleted || isRefunded || isUnderCs}
        isHighRisk={Boolean(
          liveBooking?.service_request?.ai_triage_json?.is_hazard ??
            triageResult.is_hazard ??
            triageResult.safety_alert
        )}
      />

      {/* Report Issue Modal */}
      <ReportIssueModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onSubmit={(payload) => submitIssueReport(payload)}
      />

      {/* Need Help Modal */}
      <FloatingBottomSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Completion Help"
        subtitle="Payment protection & dispute support"
        statusBadge="48h Protection"
        ariaLabel="Completion help"
        footer={
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setHelpOpen(false);
                setQuickChatOpen(true);
              }}
              className="tm-tactile flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white"
            >
              <MessageSquare size={16} strokeWidth={1.75} />
              <span>Chat with Handy</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="flex h-10 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[13px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Done
            </button>
          </div>
        }
      >
        <div className="space-y-2.5 text-left">
          {QUICK_FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
            >
              <div className="text-[13px] font-bold text-[var(--text-primary)]">
                {item.q}
              </div>
              <p className="mt-1 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </FloatingBottomSheet>
    </div>
  );
}
