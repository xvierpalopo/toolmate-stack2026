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
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { formatRupiahLocale, localizeComplaint } from "@/lib/demoLocalization";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";
import {
  MidtransPaymentSheet,
  type MidtransChargeBundle,
} from "@/components/MidtransPaymentSheet";
import {
  buildInstantDemoCharge,
  isDemoAccountSession,
} from "@/lib/demoPaymentFastPath";
import {
  ProChatSheet,
  canOpenOrderChatForStatus,
  getChatShortName,
  useOrderChatUnreadCount,
} from "@/components/ProChatSheet";
import { extractBookingHazardFlag } from "@/lib/consultDefaults";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { UserAvatar } from "@/components/UserAvatar";
import { EscrowAuditTrail } from "@/components/EscrowAuditTrail";
import { RouteStateGuard } from "@/components/RouteStateGuard";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import {
  getRouteMismatchRedirect,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";
import type { PaymentGatewayMethod, PaymentVaBank } from "@/types/database";

export default function QuoteApprovalPage() {
  const router = useRouter();
  const { locale, tr } = useLanguage();
  const {
    authUser,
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
    registerBlockingOverlay,
  } = useDemoApp();

  const isDemoSession = isDemoAccountSession(authUser);
  const chargingRef = useRef(false);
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

  const unreadChatCount = useOrderChatUnreadCount(
    activeBookingId,
    "homeowner",
    liveBooking?.issue_report?.order_chat
  );
  const chatShortTechName = getChatShortName(selectedTechName, "Pro");

  useEffect(() => {
    if (!issueOpen) return;
    return registerBlockingOverlay();
  }, [issueOpen, registerBlockingOverlay]);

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
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const mismatch = getRouteMismatchRedirect("/bookings/quote", dbStatus, {
    disputeOrigin: liveBooking?.issue_report?.dispute_origin ?? null,
    issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
    hasHandoverReport,
  }, locale);
  const showMismatchGuard = mismatch.mismatch && !sheetOpen && !confirmed;
  const isBookingNonTerminal = Boolean(
    dbStatus &&
      dbStatus !== "COMPLETED" &&
      dbStatus !== "HANDOVER_COMPLETED" &&
      dbStatus !== "REFUNDED" &&
      dbStatus !== "CANCELLED"
  );

  useLiveSync({
    enabled:
      isBookingNonTerminal &&
      !charging &&
      !checkingStatus &&
      !backupSubmitting &&
      !submitting,
    intervalMs: 4500,
    onSync: async () => {
      await refreshBookings("homeowner", { silent: true, throwOnError: true });
    },
  });
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-ORDER";

  const estMinRaw =
    liveBooking?.service_request?.ai_triage_json?.estimated_price_min ??
    triageResult.estimated_price_min;
  const estMaxRaw =
    liveBooking?.service_request?.ai_triage_json?.estimated_price_max ??
    triageResult.estimated_price_max;
  const estMin =
    typeof estMinRaw === "number" && Number.isFinite(estMinRaw) && estMinRaw > 0
      ? estMinRaw
      : null;
  const estMax =
    typeof estMaxRaw === "number" && Number.isFinite(estMaxRaw) && estMaxRaw > 0
      ? estMaxRaw
      : null;
  const hasEstimateRange = estMin !== null && estMax !== null && estMax >= estMin;
  const estimateRangeLabel = hasEstimateRange
    ? `Rp ${Math.round(estMin / 1000)}k – ${Math.round(estMax / 1000)}k`
    : null;
  const isAboveEstimate = hasEstimateRange && totalCost > estMax;
  const isBelowEstimate =
    hasEstimateRange && totalCost > 0 && totalCost < estMin;

  const gatewayMethod: PaymentGatewayMethod =
    paymentMethod === "qris" ? "QRIS" : "VA";

  const isInvoiceExpired =
    Boolean(charge && !confirmed && qrisSeconds <= 0) ||
    Boolean(
      statusMessage &&
        /\b(expire|expired|ended|timed out|cancel|cancelled|deny|denied|fail|failed|could not be completed)\b/i.test(
          statusMessage
        )
    );
  const hasActiveInvoice = Boolean(charge && !confirmed && !isInvoiceExpired);
  const paymentLocked = Boolean(charging || (!isDemoSession && hasActiveInvoice));

  const storageKey = activeBookingId
    ? `toolmate_active_charge_${activeBookingId}_REPAIR_BALANCE`
    : null;

  useEffect(() => {
    if (!storageKey || !isInvoiceExpired) return;
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  }, [storageKey, isInvoiceExpired]);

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
          chargeRes.error || "Unable to start your payment right now. Please try again."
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

    if (isDemoSession) {
      settledRef.current = false;
      setConfirmed(false);
      setChargeError(null);
      setStatusMessage(null);
      setCharge(
        buildInstantDemoCharge({
          stage: "REPAIR_BALANCE",
          method: gatewayMethod,
          bank: selectedVaBank,
          amount: remaining,
          referenceId: activeBookingId,
        })
      );
      resetQrisTimer();
      setSheetOpen(true);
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
    if (isDemoSession) {
      if (backupSubmitting || confirmed) return;
      setSelectedVaBank(bank);
      setCharge(
        buildInstantDemoCharge({
          stage: "REPAIR_BALANCE",
          method: "VA",
          bank,
          amount: remaining,
          referenceId: activeBookingId,
        })
      );
      return;
    }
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
        const txStatus = (res.data.transactionStatus || "pending").toLowerCase();
        if (txStatus === "expire" || txStatus === "expired") {
          clearPersistedCharge();
          setStatusMessage(
            "This payment window has ended. Create a new payment to continue."
          );
        } else if (
          txStatus === "cancel" ||
          txStatus === "deny" ||
          txStatus === "failure"
        ) {
          clearPersistedCharge();
          setStatusMessage(
            "This payment could not be completed. Create a new payment to try again."
          );
        } else {
          setStatusMessage(
            "Payment has not arrived yet. Finish your payment, then check again."
          );
        }
      }
    } finally {
      checkingRef.current = false;
      setCheckingStatus(false);
    }
  }

  async function handleInstantBackupPay() {
    if (!activeBookingId || chargingRef.current || backupSubmitting || confirmed) {
      return;
    }
    chargingRef.current = true;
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
      chargingRef.current = false;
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
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28"
    >
      {/* Header */}
      <header
        className={`flex items-center gap-3 ${!authUser ? "pr-[84px]" : ""}`}
      >
        <Link
          href="/bookings"
          aria-label={tr("Back to tracking", "Kembali ke lacak pesanan")}
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="text-left">
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[var(--text-primary)]">
            {tr("Review Repair Quote", "Tinjau Penawaran Perbaikan")}
          </h1>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {tr(`Order #${shortOrderId}`, `Pesanan #${shortOrderId}`)}
          </p>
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
                  {tr(`${selectedTechName} sent an itemized quote`, `${selectedTechName} mengirim rincian penawaran`)}
                </p>
                <p className="mt-0.5 text-[11.5px] text-white/75">
                  {tr("Review parts & labor before approving", "Tinjau suku cadang & jasa sebelum menyetujui")}
                </p>
              </div>
            </div>
            {activeBookingId &&
              (canOpenOrderChatForStatus(dbStatus) || isQuoteSent) && (
              <button
                type="button"
                data-testid="quote-tech-chat-btn"
                onClick={() => setChatOpen(true)}
                className="tm-tactile mt-3 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-[12.5px] font-bold text-white transition-colors hover:bg-white/20"
              >
                <MessageSquare size={14} strokeWidth={1.85} />
                <span>Chat {chatShortTechName}</span>
                {unreadChatCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1.5 text-[10px] font-extrabold text-white">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
                {tr("ITEMIZED REPAIR QUOTE", "RINCIAN PENAWARAN PERBAIKAN")}
              </span>
              <span className="font-semibold text-[var(--text-secondary)]">
                {tr("Verified Total", "Total Terverifikasi")}
              </span>
            </div>

            <h2 className="mt-2 font-display text-[16px] font-extrabold leading-snug text-[var(--text-primary)]">
              {localizeComplaint(locale, triageResult.issue_summary)}
            </h2>

            <div className="mt-3 space-y-2 text-[13px]">
              {displayedQuoteItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 text-[var(--text-primary)]"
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
                    <span className="leading-snug break-words">{localizeComplaint(locale, item.label)}</span>
                  </div>
                  <span className="shrink-0 font-semibold">
                    {formatRupiahLocale(locale, item.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="my-3 h-px bg-[var(--bg-muted)]" />

            <div className="flex items-center justify-between text-[13px] font-semibold text-[var(--text-primary)]">
              <span>{tr("Total Repair Cost", "Total Biaya Perbaikan")}</span>
              <span>{formatRupiahLocale(locale, totalCost)}</span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-[12.5px] font-bold text-[var(--success-fg)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  size={14}
                  strokeWidth={2}
                  className="shrink-0"
                />
                <span>{tr("Inspection Fee Credited", "Biaya Pengecekan Dipotong")}</span>
              </span>
              <span>-{formatRupiahLocale(locale, 35000)}</span>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
              <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                {tr("Remaining to Pay", "Sisa yang Dibayar")}
              </span>
              <span className="font-display text-[20px] font-extrabold text-[var(--text-primary)]">
                {formatRupiahLocale(locale, remaining)}
              </span>
            </div>

            {!hasEstimateRange ? (
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--text-secondary)]">
                <span>
                  {tr("Price estimate unavailable · Review itemized breakdown above", "Estimasi harga belum tersedia · Tinjau rincian di atas")}
                </span>
              </div>
            ) : isAboveEstimate ? (
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--warning-title)]">
                <AlertTriangle
                  size={13}
                  strokeWidth={1.8}
                  className="shrink-0 text-[var(--warning-fg)]"
                />
                <span>
                  {tr(
                    `Above Handy's estimate (+${formatRupiahLocale(locale, totalCost - (estMax ?? 0))}) · Est. ${estimateRangeLabel}`,
                    `Di atas estimasi Handy (+${formatRupiahLocale(locale, totalCost - (estMax ?? 0))}) · Est. ${estimateRangeLabel}`
                  )}
                </span>
              </div>
            ) : (
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--success-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--success-fg)]">
                <CheckCircle2
                  size={13}
                  strokeWidth={1.65}
                  className="shrink-0"
                />
                <span>
                  {isBelowEstimate
                    ? tr(`Below Handy's estimate · Est. ${estimateRangeLabel}`, `Di bawah estimasi Handy · Est. ${estimateRangeLabel}`)
                    : tr(`Within Handy's estimate · ${estimateRangeLabel}`, `Sesuai estimasi Handy · ${estimateRangeLabel}`)}
                </span>
              </div>
            )}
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
                        ? tr("Processing payment...", "Memproses pembayaran...")
                        : hasActiveInvoice
                          ? tr("Resume Remaining Balance Payment", "Lanjutkan Pembayaran Sisa Biaya")
                          : tr("Approve & Pay Remaining Balance", "Setujui & Bayar Sisa Biaya")}
                    </span>
                  </span>
                  {!submitting && (
                    <span
                      data-testid="approve-pay-quote-amount"
                      className="whitespace-nowrap font-display text-[14px] font-extrabold leading-tight tracking-tight text-white/95"
                    >
                      {formatRupiahLocale(locale, remaining)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  disabled={submitting || !isQuoteSent}
                  onClick={handleDecline}
                  className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-center font-display text-[13.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  {tr("Decline Quote", "Tolak Penawaran")}
                </button>
                <button
                  type="button"
                  data-testid="quote-report-issue-btn"
                  disabled={submitting || !isQuoteSent}
                  onClick={() => setIssueOpen(true)}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-center text-[12.5px] font-bold text-[var(--danger-fg)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  <AlertTriangle size={13} strokeWidth={1.9} />
                  <span>{tr("Report Issue / Contact Admin", "Laporkan Kendala / Hubungi Admin")}</span>
                </button>
              </div>

              {!isQuoteSent && !confirmed && (
                <p className="text-center text-[11.5px] font-semibold text-[var(--warning-fg)]">
                  {tr("Waiting for technician to send an itemized quote first.", "Menunggu teknisi mengirim rincian penawaran terlebih dahulu.")}
                </p>
              )}

              <p className="text-center text-[11.5px] text-[var(--text-secondary)]">
                {tr(
                  "Declining requires a Diagnostic Report so your Rp 35,000 inspection stays fair and portable.",
                  "Menolak penawaran memerlukan Laporan Diagnosa agar biaya pengecekan Rp 35.000 tetap adil dan bisa dibawa ke teknisi lain."
                )}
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
        onRetryCharge={() => {
          if (isDemoSession && activeBookingId) {
            setCharge(
              buildInstantDemoCharge({
                stage: "REPAIR_BALANCE",
                method: gatewayMethod,
                bank: selectedVaBank,
                amount: remaining,
                referenceId: activeBookingId,
              })
            );
            resetQrisTimer();
            setStatusMessage(null);
            return;
          }
          void runRepairCharge(gatewayMethod, selectedVaBank);
        }}
        onCheckStatus={handleCheckStatus}
        checkingStatus={checkingStatus}
        statusMessage={statusMessage}
        onInstantBackupPay={handleInstantBackupPay}
        backupSubmitting={backupSubmitting}
        confirmed={confirmed}
        confirmedCtaLabel={tr("Go to Completion Tracker", "Lanjut ke Konfirmasi Selesai")}
        onConfirmedNavigate={() => router.push("/bookings/complete")}
        allowChangeTech={false}
        onSwitchPaymentMethod={() => handleResetActiveInvoice(true)}
        onCancelToBookings={() => {
          clearPersistedCharge();
          setSheetOpen(false);
          router.push(activeBookingId ? "/bookings" : "/home");
        }}
        isDemoMode={isDemoSession}
      />

      <ProChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        mode="pre_arrival"
        bookingId={activeBookingId}
        peerName={selectedTechName}
        bookingStatus={dbStatus}
        hasHazardFlag={Boolean(
          extractBookingHazardFlag(liveBooking?.issue_report)?.flagged
        )}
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
            router.push("/bookings/handover");
          }
          return res;
        }}
      />
    </div>
  );
}
