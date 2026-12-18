"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  MessageSquare,
  Receipt,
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
import { BookingReceiptSheet } from "@/components/OrderHistoryAndReceiptSection";
import { RouteStateGuard } from "@/components/RouteStateGuard";
import {
  getRouteMismatchRedirect,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";
import { CompletionProofCard } from "@/components/CompletionProofCard";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  formatRupiahLocale,
  localizeComplaint,
  localizeSpecialty,
  localizeUiText,
} from "@/lib/demoLocalization";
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
  const { locale, tr } = useLanguage();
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
  const [receiptOpen, setReceiptOpen] = useState(false);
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
  }, locale);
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

  const proofState: "completed" | "ready" | "in_progress" | "waiting" =
    isCompleted
      ? "completed"
      : isReadyToConfirm
        ? "ready"
        : isInProgress
          ? "in_progress"
          : "waiting";

  const proofStatusLabel = isCompleted
    ? tr("Repair confirmed", "Perbaikan dikonfirmasi")
    : isReadyToConfirm
      ? tr("Proof of completion", "Bukti selesai")
      : isInProgress
        ? tr("Repair in progress", "Perbaikan berlangsung")
        : tr("Waiting for repair proof", "Menunggu bukti perbaikan");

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
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-36"
    >
      {/* Top Bar (leaves right clearance for Demo pill) */}
      <div
        className={`flex items-center justify-between gap-2 ${!authUser ? "pr-[84px]" : ""}`}
      >
        <Link
          href="/bookings"
          aria-label={tr("Back to order tracking", "Kembali ke lacak pesanan")}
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
          {tr("Completion & Review", "Selesai & Ulasan")}
        </h1>
        <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
          {tr(`Order #${shortOrderId}`, `Pesanan #${shortOrderId}`)} · {selectedTechName} ({localizeSpecialty(locale, selectedTechSpecialty)})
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
            proofState={proofState}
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
                {tr("Itemized Repair Summary", "Rincian Biaya Perbaikan")}
              </h2>
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {locale === "id"
                  ? `${summaryItems.length} item`
                  : `${summaryItems.length} item${summaryItems.length === 1 ? "" : "s"}`}
              </span>
            </div>

            {summaryItems.length === 0 ? (
              <p className="mt-3 text-[12px] text-[var(--text-secondary)]">
                {tr(
                  "Itemized breakdown will appear once the repair quote is finalized.",
                  "Rincian biaya akan muncul setelah penawaran perbaikan disetujui."
                )}
              </p>
            ) : (
            <div className="mt-3 space-y-2 text-[12.5px]">
              {summaryItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2.5"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <span
                      className={`mt-0.5 shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                        item.section === "parts"
                          ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                          : "border-[#E63E32]/25 bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      }`}
                    >
                      {item.section === "parts" ? tr("Parts", "Suku Cadang") : tr("Labor", "Jasa")}
                    </span>
                    <span className="font-medium leading-snug break-words text-[var(--text-primary)]">
                      {localizeComplaint(locale, item.label)}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold text-[var(--text-primary)]">
                    {formatRupiahLocale(locale, item.amount)}
                  </span>
                </div>
              ))}
            </div>
            )}

            <div className="my-3 h-px bg-[var(--bg-muted)]" />

            <div className="flex items-center justify-between text-[12.5px] font-semibold text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="text-[var(--text-primary)]">{formatRupiahLocale(locale, totalPaid)}</span>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-[12px] font-bold text-[var(--success-fg)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} strokeWidth={2} className="shrink-0" />
                <span>{tr("Inspection Fee Credited", "Biaya Pengecekan Dipotong")}</span>
              </span>
              <span>-{formatRupiahLocale(locale, 35000)}</span>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                  Total
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {tr("Repair balance after inspection credit", "Sisa biaya setelah potongan pengecekan")}
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap font-display text-[18px] font-extrabold text-[var(--text-primary)]">
                {formatRupiahLocale(locale, balanceAfterCredit)}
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
                    {tr(`Payment Released to ${selectedTechName} ✓`, `Pembayaran Dicairkan ke ${selectedTechName} ✓`)}
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-[1.45] text-[var(--text-primary)]">
                    {tr(
                      `${formatRupiahLocale(locale, totalPaid)} released after your confirmation. Thank you for booking with ToolMate!`,
                      `${formatRupiahLocale(locale, totalPaid)} dicairkan setelah konfirmasi Anda. Terima kasih telah memesan di ToolMate!`
                    )}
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
                  {tr("Book a New Repair", "Pesan Perbaikan Baru")}
                </button>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/home"
                    className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[var(--success-border)] bg-[var(--bg-card)] px-4 text-center font-display text-[13px] font-bold text-[var(--success-fg)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    {tr("Back to Home", "Kembali ke Beranda")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setQuickChatOpen(true)}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-center text-[12.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <MessageSquare size={13} strokeWidth={1.75} />
                    <span>{tr("Need Help? Ask Handy", "Butuh Bantuan? Tanya Handy")}</span>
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
                    {tr("Under ToolMate Support Review", "Dalam Tinjauan Tim Bantuan ToolMate")}
                  </div>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                    {tr(
                      "Funds safely held in escrow — payout paused during mediation until our support team finishes reviewing this case.",
                      "Dana aman ditahan di escrow — belum diteruskan ke teknisi hingga mediasi tim bantuan selesai."
                    )}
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
                  <span>{tr("Chat with Handy Support", "Chat Bantuan Handy")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    startNewRepair();
                    router.push("/scan");
                  }}
                  className="flex h-10 w-full items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 font-display text-[12.5px] font-bold text-[var(--text-primary)]"
                >
                  {tr("Book a New Repair", "Pesan Perbaikan Baru")}
                </button>
              </div>
            </section>
          ) : isRefunded ? (
            <section className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                {tr("Payment Refunded to Your Account", "Dana Dikembalikan ke Metode Bayar Asal")}
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                {tr(
                  "Your held payment has been returned in full. You can book another verified technician anytime.",
                  "Pembayaran Anda telah dikembalikan penuh. Anda dapat memesan teknisi terverifikasi lain kapan saja."
                )}
              </p>
              <Link
                href="/technicians"
                className="mt-3 flex h-10 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[13px] font-bold text-white"
              >
                {tr("Find Another Technician", "Cari Teknisi Lain")}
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
                    {tr("Payout Paused · Issue Open", "Pencairan Ditahan · Kendala Aktif")}
                  </div>
                  <p className="mt-1 text-[12px] font-semibold leading-snug text-[var(--danger-title)]">
                    {tr(
                      "Funds safely held in escrow — payout paused during mediation.",
                      "Dana aman ditahan di escrow — belum diteruskan ke teknisi hingga mediasi selesai."
                    )}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-primary)]">
                    <span className="font-bold">{issueReport?.category}:</span>{" "}
                    {issueReport?.description ||
                      tr("Submitted for ToolMate Payment Protection review.", "Dikirim untuk tinjauan Perlindungan Pembayaran ToolMate.")}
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
                  {withdrawing ? tr("Restoring...", "Memulihkan...") : tr("Withdraw Issue Report", "Tarik Laporan Kendala")}
                </button>
                <button
                  type="button"
                  onClick={() => setQuickChatOpen(true)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--bg-header)] px-3 text-[12px] font-bold text-white"
                >
                  <MessageSquare size={13} strokeWidth={1.75} />
                  <span>{tr("Chat Support", "Chat Bantuan")}</span>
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
                    {tr(`Total paid ${formatRupiahLocale(locale, totalPaid)} · Protected`, `Total dibayar ${formatRupiahLocale(locale, totalPaid)} · Terlindungi`)}
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    {tr(
                      "Funds safely held in escrow during the 48-hour window — payout releases only after you confirm or after 48 hours if no issue is reported.",
                      "Dana aman ditahan di escrow selama masa tahan 48 jam — belum diteruskan ke teknisi hingga Anda konfirmasi atau 48 jam tanpa kendala."
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <SwipeToConfirm
                  label={tr("Swipe to Release Payment", "Geser untuk Cairkan Pembayaran")}
                  submittingLabel={tr("Releasing protected payment...", "Mencairkan pembayaran...")}
                  fallbackButtonLabel={tr("Or tap to confirm repair complete", "Atau ketuk untuk konfirmasi selesai")}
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
                  <span>{tr("Report Issue / Contact Admin", "Laporkan Kendala / Hubungi Admin")}</span>
                </button>
              </div>
            </section>
          ) : isInProgress ? (
            <section className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-left">
              <div className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                {tr(`Waiting for ${selectedTechName} to Mark Complete`, `Menunggu ${selectedTechName} Menandai Selesai`)}
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                {tr(
                  `Remaining balance (${formatRupiahLocale(locale, balanceAfterCredit)}) stays held until repair completion proof is uploaded.`,
                  `Sisa biaya (${formatRupiahLocale(locale, balanceAfterCredit)}) tetap ditahan sampai bukti selesai diunggah.`
                )}
              </p>
              <Link
                href="/bookings"
                className="mt-3 flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                {tr("Back to Live Tracking", "Kembali ke Lacak Pesanan")}
              </Link>
            </section>
          ) : isQuoteWaiting ? (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                {tr("Quote Waiting for Your Approval", "Penawaran Menunggu Persetujuan Anda")}
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                {tr(
                  "Approve the itemized quote first before repair completion can be confirmed.",
                  "Setujui rincian penawaran terlebih dahulu sebelum perbaikan dapat dikonfirmasi selesai."
                )}
              </p>
              <Link
                href="/bookings/quote"
                className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13px] font-bold text-white"
              >
                {tr("Review Itemized Quote", "Tinjau Rincian Penawaran")}
              </Link>
            </section>
          ) : (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                {tr("Repair Not Ready for Confirmation Yet", "Perbaikan Belum Siap Dikonfirmasi")}
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                {tr(
                  "Your technician needs to accept the booking, send a quote, and upload completion proof before payment release unlocks.",
                  "Teknisi perlu menerima pesanan, mengirim penawaran, dan mengunggah bukti selesai sebelum pencairan dana dibuka."
                )}
              </p>
              <div className="mt-3">
                <Link
                  href="/bookings"
                  className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  {tr("Back to Live Tracking", "Kembali ke Lacak Pesanan")}
                </Link>
              </div>
            </section>
          )}

          <EscrowAuditTrail
            transactions={liveBooking?.escrow_transactions}
            bookingStatus={dbStatus}
            role="homeowner"
          />

          {liveBooking && (
            <button
              type="button"
              data-testid="complete-open-receipt-btn"
              onClick={() => setReceiptOpen(true)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Receipt size={15} strokeWidth={1.9} />
              <span>
                {tr(
                  "View Payment Receipt & Breakdown",
                  "Lihat Bukti & Rincian Transaksi"
                )}
              </span>
            </button>
          )}
        </div>

        {/* Single Unified Verified Review (shown ONLY after COMPLETED) */}
        {isCompleted && (
          <div>
            <section
              data-testid="single-review-card"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
            >
              <h2 className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                {tr(`Rate ${selectedTechName}`, `Beri Nilai untuk ${selectedTechName}`)}
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                {tr(
                  "Your verified review helps homeowners near you pick trusted pros.",
                  "Ulasan terverifikasi Anda membantu pemilik rumah lain memilih teknisi tepercaya."
                )}
              </p>

              {!repairBalancePaid ? (
                <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-left">
                  <div className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                    {tr("Complete your repair payment first", "Selesaikan pembayaran perbaikan dulu")}
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                    {tr(
                      "Reviews unlock after you approve the quote and pay the remaining repair balance.",
                      "Ulasan terbuka setelah Anda menyetujui penawaran dan melunasi sisa biaya perbaikan."
                    )}
                  </p>
                  <Link
                    href="/bookings/quote"
                    className="tm-tactile mt-3.5 flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white"
                  >
                    {tr("Go to Quote & Pay", "Lihat Penawaran & Bayar")}
                  </Link>
                </div>
              ) : (
                <div className="mt-4 space-y-5">
                  {/* Interactive 1-5 Star Rating (default 0/5, required >= 1 star) */}
                  <div>
                    <div className="text-[11.5px] font-bold text-[var(--text-secondary)]">
                      {tr("Overall Rating *", "Penilaian Keseluruhan *")}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={tr("Star rating", "Penilaian bintang")}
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
                      {tr("Highlights (Optional)", "Keunggulan (Opsional)")}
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
                            {localizeUiText(locale, tag)}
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
                        <span>{tr("Review Submitted", "Ulasan Terkirim")}</span>
                      </div>
                      {reviewComment ? (
                        <p className="mt-1 text-[12.5px] text-[var(--text-primary)]">
                          &ldquo;{reviewComment}&rdquo;
                        </p>
                      ) : (
                        <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                          {tr(
                            "Rating & highlights saved with your completed order.",
                            "Rating & keunggulan tersimpan di pesanan Anda."
                          )}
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
                            {tr("Comment (Optional)", "Komentar (Opsional)")}
                          </label>
                          <VoiceMicButton
                            value={note}
                            onChange={setNote}
                            ariaLabel={tr("Speak review comment", "Ucapkan komentar ulasan")}
                          />
                        </div>
                        <textarea
                          id="review-comment-input"
                          ref={reviewTextareaRef}
                          rows={2}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder={tr("Share how the repair went (optional)...", "Ceritakan pengalaman perbaikan Anda (opsional)...")}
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
                          ? tr("Submitting Review...", "Mengirim Ulasan...")
                          : rating < 1
                            ? tr("Select a Star Rating to Submit", "Pilih Bintang untuk Mengirim")
                            : tr("Submit Review", "Kirim Ulasan")}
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

      <BookingReceiptSheet
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        booking={liveBooking}
        role="homeowner"
      />

      {/* Need Help Modal */}
      <FloatingBottomSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={tr("Completion Help", "Bantuan Penyelesaian")}
        subtitle={tr("Payment protection & dispute support", "Perlindungan pembayaran & bantuan kendala")}
        statusBadge={tr("48h Protection", "Perlindungan 48 Jam")}
        ariaLabel={tr("Completion help", "Bantuan penyelesaian")}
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
              <span>{tr("Chat with Handy", "Chat dengan Handy")}</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="flex h-10 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[13px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              {tr("Done", "Selesai")}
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
                {item.q === QUICK_FAQS[0].q
                  ? tr(item.q, "Apa yang terjadi setelah saya konfirmasi selesai?")
                  : tr(item.q, "Bagaimana jika masalah muncul lagi sebelum 48 jam?")}
              </div>
              <p className="mt-1 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                {item.q === QUICK_FAQS[0].q
                  ? tr(item.a, "Sisa pembayaran perbaikan langsung diteruskan ke teknisi terverifikasi Anda.")
                  : tr(item.a, "Ketuk Laporkan Kendala sebelum 48 jam berakhir untuk menahan pencairan dan melampirkan bukti.")}
              </p>
            </div>
          ))}
        </div>
      </FloatingBottomSheet>
    </div>
  );
}
