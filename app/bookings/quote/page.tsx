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
} from "lucide-react";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";
import {
  MidtransPaymentSheet,
  type MidtransChargeBundle,
} from "@/components/MidtransPaymentSheet";
import { ProChatSheet } from "@/components/ProChatSheet";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { UserAvatar } from "@/components/UserAvatar";
import { EscrowAuditTrail } from "@/components/EscrowAuditTrail";
import { RouteStateGuard } from "@/components/RouteStateGuard";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import { getRouteMismatchRedirect } from "@/lib/bookingRoutes";
import type { PaymentGatewayMethod, PaymentVaBank } from "@/types/database";

export default function QuoteApprovalPage() {
  const router = useRouter();
  const {
    activeBookingId,
    liveBooking,
    selectedTechId,
    selectedTechName,
    selectedTechInitials,
    selectedTechAvatarUrl,
    quoteItems,
    serverTotalQuote,
    serverRemainingAmount,
    triageResult,
    bookingStage,
    paymentMethod,
    setPaymentMethod,
    selectedVaBank,
    setSelectedVaBank,
    qrisSeconds,
    resetQrisTimer,
    initiateMidtransCharge,
    checkMidtransPaymentStatus,
    confirmInstantEscrowBackup,
    approveQuote,
    declineQuote,
    submitIssueReport,
    refreshBookings,
  } = useDemoApp();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [charge, setCharge] = useState<MidtransChargeBundle | null>(null);
  const [charging, setCharging] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [backupSubmitting, setBackupSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);

  useEffect(() => {
    void refreshBookings("homeowner");
  }, [refreshBookings]);

  const displayedQuoteItems = (
    liveBooking?.quote_items && liveBooking.quote_items.length > 0
      ? liveBooking.quote_items
      : quoteItems
  ).map((item, idx) => ({
    id: item.id || `quote-item-${idx}`,
    section: item.section === "labor" ? "labor" : "parts",
    label: item.label,
    amount: Number(item.amount),
  }));

  const isQuoteSent =
    liveBooking?.status === "QUOTE_SENT" || bookingStage === "quote_sent";

  const totalCost =
    liveBooking?.total_quote ??
    serverTotalQuote ??
    displayedQuoteItems.reduce((sum, item) => sum + item.amount, 0);
  const remaining =
    liveBooking?.remaining_amount ??
    serverRemainingAmount ??
    Math.max(0, totalCost - 35000);

  const dbStatus = liveBooking?.status ?? null;
  const isDeclined =
    dbStatus === "DECLINED_PENDING_REPORT" ||
    dbStatus === "HANDOVER_REVIEW" ||
    dbStatus === "HANDOVER_COMPLETED" ||
    bookingStage === "declined_report_required" ||
    bookingStage === "handover_review" ||
    bookingStage === "handover_completed";
  const isInProgressOrDone =
    dbStatus === "IN_PROGRESS" ||
    dbStatus === "PENDING_CONFIRMATION" ||
    dbStatus === "COMPLETED" ||
    bookingStage === "in_progress" ||
    bookingStage === "pending_confirmation" ||
    bookingStage === "completed";
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) => tx.diagnostic_handover_report)
  );
  const mismatch = getRouteMismatchRedirect("/bookings/quote", dbStatus, {
    issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
    hasHandoverReport,
  });
  const showMismatchGuard = mismatch.mismatch && !sheetOpen && !confirmed;
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  const gatewayMethod: PaymentGatewayMethod =
    paymentMethod === "qris" ? "QRIS" : "VA";

  const isInvoiceExpired =
    Boolean(charge && charge.payment.method === "QRIS" && qrisSeconds <= 0) ||
    Boolean(
      statusMessage &&
        /\b(expire|expired|cancel|cancelled|deny|denied|fail|failed)\b/i.test(
          statusMessage
        )
    );
  const hasActiveInvoice = Boolean(charge && !confirmed && !isInvoiceExpired);
  const paymentLocked = Boolean(charging || hasActiveInvoice);

  const storageKey = activeBookingId
    ? `toolmate_active_charge_${activeBookingId}_REPAIR_BALANCE`
    : null;

  useEffect(() => {
    if (!storageKey || charge || confirmed || !isQuoteSent) return;
    let cancelled = false;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        charge?: MidtransChargeBundle;
        createdAtMs?: number;
      };
      if (
        parsed?.charge?.payment?.orderId &&
        typeof parsed.createdAtMs === "number" &&
        Date.now() - parsed.createdAtMs < 15 * 60 * 1000
      ) {
        const restored = parsed.charge;
        Promise.resolve().then(() => {
          if (cancelled) return;
          setCharge(restored);
          setPaymentMethod(
            restored.payment.method === "QRIS" ? "qris" : "ewallet_va"
          );
          if (restored.payment.bank) {
            setSelectedVaBank(restored.payment.bank);
          }
        });
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage errors
    }
    return () => {
      cancelled = true;
    };
  }, [storageKey, charge, confirmed, isQuoteSent, setPaymentMethod, setSelectedVaBank]);

  function clearPersistedCharge() {
    if (!storageKey) return;
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  }

  function isAlreadyPaidResponse(code?: string, error?: string): boolean {
    if (
      code === "STAGE_ALREADY_PAID" ||
      code === "REPAIR_BALANCE_ALREADY_PAID"
    ) {
      return true;
    }
    return Boolean(error && /already\s+(been\s+)?paid/i.test(error));
  }

  function handleAlreadyPaidRedirect() {
    setChargeError(null);
    setStatusMessage(
      "This repair balance is already paid. Opening completion tracker..."
    );
    window.setTimeout(() => {
      router.push("/bookings/complete");
    }, 650);
  }

  async function runRepairCharge(
    method: PaymentGatewayMethod,
    bank: PaymentVaBank
  ) {
    if (!activeBookingId) return;
    setCharging(true);
    setChargeError(null);
    setStatusMessage(null);
    try {
      const chargeRes = await initiateMidtransCharge({
        bookingId: activeBookingId,
        stage: "REPAIR_BALANCE",
        method,
        bank: method === "VA" ? bank : undefined,
      });
      if (!chargeRes.ok || !chargeRes.data) {
        if (isAlreadyPaidResponse(chargeRes.code, chargeRes.error)) {
          handleAlreadyPaidRedirect();
          return;
        }
        setChargeError(
          chargeRes.error || "Unable to create Midtrans payment charge."
        );
        return;
      }
      settledRef.current = false;
      setCharge(chargeRes.data);
      resetQrisTimer();
      try {
        window.sessionStorage.setItem(
          `toolmate_active_charge_${activeBookingId}_REPAIR_BALANCE`,
          JSON.stringify({
            charge: chargeRes.data,
            createdAtMs: Date.now(),
          })
        );
      } catch {
        // Ignore storage errors
      }
    } finally {
      setCharging(false);
    }
  }

  async function handleApprove() {
    if (submitting) return;
    setErrorMsg(null);
    if (!activeBookingId) {
      setErrorMsg("No active booking found. Return to bookings and try again.");
      return;
    }
    if (remaining <= 0 && totalCost > 0) {
      setSubmitting(true);
      const res = await approveQuote();
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error || "Unable to approve quote.");
        return;
      }
      router.push("/bookings/complete");
      return;
    }

    if (hasActiveInvoice) {
      setSheetOpen(true);
      return;
    }

    settledRef.current = false;
    setConfirmed(false);
    setCharge(null);
    setChargeError(null);
    setStatusMessage(null);
    setSheetOpen(true);
    void runRepairCharge(gatewayMethod, selectedVaBank);
  }

  function handleChangeBank(bank: PaymentVaBank) {
    if (paymentLocked) return;
    setSelectedVaBank(bank);
    if (!charging) {
      void runRepairCharge("VA", bank);
    }
  }

  const checkingRef = useRef(false);
  const settledRef = useRef(false);

  async function handleCheckStatus() {
    if (
      !charge?.payment.orderId ||
      checkingStatus ||
      checkingRef.current ||
      confirmed ||
      settledRef.current
    ) {
      return;
    }
    checkingRef.current = true;
    setCheckingStatus(true);
    setStatusMessage(null);
    try {
      const res = await checkMidtransPaymentStatus({
        orderId: charge.payment.orderId,
        stage: "REPAIR_BALANCE",
        bookingId: activeBookingId ?? undefined,
      });
      if (!res.ok || !res.data) {
        if (isAlreadyPaidResponse(res.code, res.error)) {
          settledRef.current = true;
          clearPersistedCharge();
          handleAlreadyPaidRedirect();
          return;
        }
        setStatusMessage(res.error || "Unable to check payment status yet.");
        return;
      }
      if (res.data.settled) {
        settledRef.current = true;
        clearPersistedCharge();
        setConfirmed(true);
      } else {
        const txStatus = res.data.transactionStatus || "pending";
        setStatusMessage(
          `Current status: ${txStatus}. Complete payment in Midtrans Simulator, then check again.`
        );
      }
    } finally {
      checkingRef.current = false;
      setCheckingStatus(false);
    }
  }

  async function handleInstantBackupPay() {
    if (!activeBookingId || backupSubmitting || confirmed) return;
    setBackupSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await confirmInstantEscrowBackup({
        bookingId: activeBookingId,
        stage: "REPAIR_BALANCE",
        method: gatewayMethod,
        bank: selectedVaBank,
      });
      if (!res.ok) {
        if (isAlreadyPaidResponse(res.code, res.error)) {
          handleAlreadyPaidRedirect();
          return;
        }
        setStatusMessage(res.error || "Unable to confirm repair payment.");
        return;
      }
      clearPersistedCharge();
      setConfirmed(true);
    } finally {
      setBackupSubmitting(false);
    }
  }

  const instantPayHandlerRef = useRef(handleInstantBackupPay);
  useEffect(() => {
    instantPayHandlerRef.current = handleInstantBackupPay;
  });

  useEffect(() => {
    function onDemoInstantPay() {
      setSheetOpen(true);
      void instantPayHandlerRef.current();
    }
    window.addEventListener("toolmate:demo-instant-pay", onDemoInstantPay);
    return () => {
      window.removeEventListener("toolmate:demo-instant-pay", onDemoInstantPay);
    };
  }, []);

  function handleResetActiveInvoice(closeSheet: boolean) {
    clearPersistedCharge();
    settledRef.current = false;
    setCharge(null);
    setChargeError(null);
    setStatusMessage(null);
    if (closeSheet) {
      setSheetOpen(false);
    }
  }

  async function handleDecline() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await declineQuote();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to decline quote.");
      return;
    }
    router.push("/bookings/handover");
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/bookings"
          aria-label="Back to tracking"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="text-left">
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[var(--text-primary)]">
            Review Repair Quote
          </h1>
          <p className="text-[12px] text-[var(--text-secondary)]">#{shortOrderId}</p>
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Banner + Quote Breakdown */}
        <div className="space-y-3">
          <section className="rounded-2xl bg-[var(--bg-header)] p-3.5 text-left">
            <div className="flex items-center gap-3">
              <UserAvatar
                src={resolveTechnicianAvatarUrl(
                  selectedTechId,
                  selectedTechAvatarUrl
                )}
                name={selectedTechName}
                initials={selectedTechInitials}
                size="md"
                tone="light"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-bold leading-snug text-white">
                  {selectedTechName} sent an itemized quote
                </p>
                <p className="mt-0.5 text-[11.5px] text-white/75">
                  Review parts &amp; labor before approving
                </p>
              </div>
            </div>
            {activeBookingId && (
              <button
                type="button"
                data-testid="quote-tech-chat-btn"
                onClick={() => setChatOpen(true)}
                className="tm-tactile mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-[12px] font-bold text-white transition-colors hover:bg-white/20"
              >
                <MessageSquare size={14} strokeWidth={1.85} />
                <span>Chat Technician</span>
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
                ITEMIZED REPAIR QUOTE
              </span>
              <span className="font-semibold text-[var(--text-secondary)]">
                Server-Verified Total
              </span>
            </div>

            <h2 className="mt-2 font-display text-[16px] font-extrabold leading-snug text-[var(--text-primary)]">
              {triageResult.issue_summary}
            </h2>

            <div className="mt-3 space-y-2 text-[13px]">
              {displayedQuoteItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-[var(--text-primary)]"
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
                    <span className="truncate">{item.label}</span>
                  </div>
                  <span className="shrink-0 font-semibold">
                    {formatRupiah(item.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="my-3 h-px bg-[var(--bg-muted)]" />

            <div className="flex items-center justify-between text-[13px] font-semibold text-[var(--text-primary)]">
              <span>Total Repair Cost</span>
              <span>{formatRupiah(totalCost)}</span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-[12.5px] font-bold text-[var(--success-fg)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  size={14}
                  strokeWidth={2}
                  className="shrink-0"
                />
                <span>Inspection Fee Credited</span>
              </span>
              <span>-Rp 35,000</span>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
              <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                Remaining to Pay
              </span>
              <span className="font-display text-[20px] font-extrabold text-[var(--text-primary)]">
                {formatRupiah(remaining)}
              </span>
            </div>

            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--success-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--success-fg)]">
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

        {/* Payment Selector + 1-Row Decline/Approve Actions */}
        <div className="space-y-3">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-left text-[12px] font-semibold text-[var(--danger-title)]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {showMismatchGuard ? (
            <RouteStateGuard
              currentLabel={mismatch.targetLabel}
              targetHref={mismatch.targetHref}
              autoRedirectMs={2000}
            />
          ) : isDeclined ? (
            <div className="space-y-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-left text-[13px] text-[var(--warning-title)]">
              <div>
                <span className="inline-flex rounded-md border border-[#D97706]/40 bg-[var(--bg-card)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--warning-title)]">
                  Inspection Protection &amp; Carry-Forward Report
                </span>
                <p className="mt-1.5 font-display font-bold text-[var(--danger-title)]">
                  {dbStatus === "HANDOVER_COMPLETED"
                    ? "Handover Report Approved"
                    : dbStatus === "HANDOVER_REVIEW"
                      ? "Handover Report Ready for Your Review"
                      : "Quote Declined · Handover Report Pending"}
                </p>
              </div>
              <p className="text-[12.5px] leading-snug">
                {dbStatus === "HANDOVER_COMPLETED"
                  ? `${selectedTechName}'s handover report is saved and Rp 35,000 has been released. You can carry these diagnostic findings to another technician.`
                  : dbStatus === "HANDOVER_REVIEW"
                    ? `${selectedTechName} uploaded the diagnostic handover report. Review it before releasing the Rp 35,000 inspection fee.`
                    : `${selectedTechName} must submit a structured handover report (fault photo + root cause + parts spec) for your review before Rp 35,000 is released.`}
              </p>
              <Link
                href="/bookings/handover"
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--bg-header)] text-center font-display text-[13.5px] font-bold text-white"
              >
                Open Handover Report →
              </Link>
            </div>
          ) : isInProgressOrDone ? (
            <div className="space-y-3 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left text-[13px] text-[var(--success-fg)]">
              <div className="flex items-center gap-2 font-display font-bold">
                <CheckCircle2
                  size={18}
                  strokeWidth={1.75}
                  className="shrink-0"
                />
                <span>
                  {bookingStage === "in_progress"
                    ? "Quote Approved · Repair in Progress"
                    : "Repair Completion Ready"}
                </span>
              </div>
              <p className="text-[12.5px]">
                Remaining {formatRupiah(remaining)} is held safely until confirmed.
              </p>
              <Link
                href="/bookings/complete"
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] text-center font-display text-[14px] font-bold text-white"
              >
                Go to Completion Tracker →
              </Link>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <PaymentMethodSelector
                locked={paymentLocked}
                onCancelActiveInvoice={
                  hasActiveInvoice
                    ? () => handleResetActiveInvoice(false)
                    : undefined
                }
              />

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={submitting || !isQuoteSent}
                  onClick={handleApprove}
                  data-testid="approve-pay-quote-btn"
                  className="tm-tactile flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-center text-white focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  <span className="inline-flex items-center justify-center gap-1.5 font-display text-[13.5px] font-bold leading-tight">
                    <ShieldCheck
                      size={15}
                      strokeWidth={1.85}
                      className="shrink-0"
                    />
                    <span>
                      {submitting
                        ? "Processing payment..."
                        : hasActiveInvoice
                          ? "Resume Remaining Balance Payment"
                          : "Approve & Pay Remaining Balance"}
                    </span>
                  </span>
                  {!submitting && (
                    <span
                      data-testid="approve-pay-quote-amount"
                      className="whitespace-nowrap font-display text-[14px] font-extrabold leading-tight tracking-tight text-white/95"
                    >
                      {formatRupiah(remaining)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  disabled={submitting || !isQuoteSent}
                  onClick={handleDecline}
                  className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-center font-display text-[13.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  Decline Quote
                </button>
                <button
                  type="button"
                  data-testid="quote-report-issue-btn"
                  disabled={submitting || !isQuoteSent}
                  onClick={() => setIssueOpen(true)}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-center text-[12.5px] font-bold text-[var(--danger-fg)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  <AlertTriangle size={13} strokeWidth={1.9} />
                  <span>Report Issue / Contact Admin</span>
                </button>
              </div>

              {!isQuoteSent && (
                <p className="text-center text-[11.5px] font-semibold text-[var(--warning-fg)]">
                  Waiting for technician to send an itemized quote first.
                </p>
              )}

              <p className="text-center text-[11.5px] text-[var(--text-secondary)]">
                Declining requires an Inspection Protection &amp; Carry-Forward
                Report so your Rp 35,000 inspection stays fair and portable.
              </p>
            </div>
          )}

          <EscrowAuditTrail transactions={liveBooking?.escrow_transactions} />
        </div>
      </div>

      {/* Stage 2 Midtrans Payment Sheet */}
      <MidtransPaymentSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        stage="REPAIR_BALANCE"
        amount={remaining}
        technicianName={selectedTechName}
        qrisSeconds={qrisSeconds}
        charge={charge}
        charging={charging}
        chargeError={chargeError}
        selectedBank={selectedVaBank}
        onChangeBank={handleChangeBank}
        onRetryCharge={() =>
          void runRepairCharge(gatewayMethod, selectedVaBank)
        }
        onCheckStatus={handleCheckStatus}
        checkingStatus={checkingStatus}
        statusMessage={statusMessage}
        onInstantBackupPay={handleInstantBackupPay}
        backupSubmitting={backupSubmitting}
        confirmed={confirmed}
        confirmedCtaLabel="Go to Completion Tracker"
        onConfirmedNavigate={() => router.push("/bookings/complete")}
        onSwitchPaymentMethod={() => handleResetActiveInvoice(true)}
        onChangeTechnician={() => {
          clearPersistedCharge();
          setSheetOpen(false);
          router.push("/technicians");
        }}
        onCancelToBookings={() => {
          clearPersistedCharge();
          setSheetOpen(false);
          router.push(activeBookingId ? "/bookings" : "/home");
        }}
      />

      <ProChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={selectedTechName}
        isHighRisk={Boolean(
          liveBooking?.service_request?.ai_triage_json?.is_hazard ??
            triageResult.is_hazard ??
            triageResult.safety_alert
        )}
      />

      <ReportIssueModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onSubmit={async (payload) => {
          const res = await submitIssueReport(payload);
          if (res.ok) {
            router.push("/bookings/complete");
          }
          return res;
        }}
      />
    </div>
  );
}
