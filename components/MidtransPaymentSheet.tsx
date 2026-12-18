"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  RefreshCw,
  XCircle,
  Zap,
} from "lucide-react";
import {
  FloatingBottomSheet,
  type BottomSheetCloseTrigger,
} from "@/components/FloatingBottomSheet";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { BankLogo } from "@/components/BankLogo";
import { CredConfirmationView } from "@/components/SwipeToConfirm";
import { formatCountdown } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { formatRupiahLocale } from "@/lib/demoLocalization";
import { getMidtransSimulatorCopyPayload } from "@/lib/midtransCopy";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import type {
  EscrowStage,
  MidtransChargePaymentView,
  PaymentVaBank,
} from "@/types/database";

const VA_BANKS: { id: PaymentVaBank; label: string }[] = [
  { id: "BCA", label: "BCA" },
  { id: "MANDIRI", label: "Mandiri" },
  { id: "BNI", label: "BNI" },
  { id: "BRI", label: "BRI" },
];

export interface MidtransChargeBundle {
  mode: "midtrans_sandbox" | "local_fallback";
  reason?: string;
  payment: MidtransChargePaymentView;
}

interface MidtransPaymentSheetProps {
  open: boolean;
  onClose: () => void;
  stage: EscrowStage | "ONLINE_CONSULT";
  amount: number;
  technicianName: string;
  qrisSeconds?: number;
  charge: MidtransChargeBundle | null;
  charging: boolean;
  chargeError: string | null;
  selectedBank: PaymentVaBank;
  onChangeBank: (bank: PaymentVaBank) => void;
  onRetryCharge: () => void;
  onCheckStatus: () => Promise<void>;
  checkingStatus: boolean;
  statusMessage: string | null;
  onInstantBackupPay: () => Promise<void>;
  backupSubmitting: boolean;
  confirmed: boolean;
  confirmedCtaLabel: string;
  onConfirmedNavigate: () => void;
  onSwitchPaymentMethod?: () => void;
  onChangeTechnician?: () => void;
  onCancelToBookings?: () => void;
  allowChangeTech?: boolean;
  isDemoMode?: boolean;
}

export function MidtransPaymentSheet({
  open,
  onClose,
  stage,
  amount,
  technicianName,
  qrisSeconds = 899,
  charge,
  charging,
  chargeError,
  selectedBank,
  onChangeBank,
  onRetryCharge,
  onCheckStatus,
  checkingStatus,
  statusMessage,
  onInstantBackupPay,
  backupSubmitting,
  confirmed,
  confirmedCtaLabel,
  onConfirmedNavigate,
  onSwitchPaymentMethod,
  onChangeTechnician,
  onCancelToBookings,
  allowChangeTech = true,
  isDemoMode = false,
}: MidtransPaymentSheetProps) {
  const { locale, t, tr } = useLanguage();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [failedQrOrderId, setFailedQrOrderId] = useState<string | null>(null);
  const [cancelPromptOpen, setCancelPromptOpen] = useState(false);
  const [cancelPromptOrderId, setCancelPromptOrderId] = useState<string | null>(
    null
  );
  const [isChecking, setIsChecking] = useState(false);
  const [redirectSeconds, setRedirectSeconds] = useState(3);
  const navigatedRef = useRef(false);
  const hasSettledRef = useRef(false);
  const quickPayLockRef = useRef(false);
  const onConfirmedNavigateRef = useRef(onConfirmedNavigate);

  useEffect(() => {
    onConfirmedNavigateRef.current = onConfirmedNavigate;
  }, [onConfirmedNavigate]);

  const payment = charge?.payment ?? null;

  useEffect(() => {
    if (confirmed) {
      hasSettledRef.current = true;
    }
  }, [confirmed]);

  useEffect(() => {
    if (!open) {
      hasSettledRef.current = false;
    }
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setCancelPromptOpen(false);
        setCancelPromptOrderId(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, payment?.orderId, charging]);

  const handleNavigateOnce = useCallback(() => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    setCancelPromptOpen(false);
    setCancelPromptOrderId(null);
    onConfirmedNavigateRef.current();
  }, []);

  useEffect(() => {
    if (!open || !confirmed) {
      navigatedRef.current = false;
      return;
    }
    if (stage === "REPAIR_BALANCE") {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) setRedirectSeconds(3);
      });
      const intervalId = window.setInterval(() => {
        setRedirectSeconds((prev) => (prev > 1 ? prev - 1 : 1));
      }, 1000);
      const navTimer = window.setTimeout(() => {
        handleNavigateOnce();
      }, 3000);
      return () => {
        cancelled = true;
        window.clearInterval(intervalId);
        window.clearTimeout(navTimer);
      };
    }
    const timer = window.setTimeout(() => {
      handleNavigateOnce();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [open, confirmed, stage, handleNavigateOnce]);

  const isDemoFastPath = Boolean(isDemoMode || charge?.reason === "demo_fast_path");
  const isSandbox = !isDemoFastPath && charge?.mode === "midtrans_sandbox";
  const isQris = payment?.method === "QRIS";
  const activeBank = payment?.bank ?? selectedBank;
  const isMandiri =
    !isQris && (activeBank === "MANDIRI" || Boolean(payment?.billerCode));
  const resolvedAmount = payment?.amount ?? amount;
  const busy = charging || checkingStatus || isChecking || backupSubmitting;
  const isStatusExpiredOrFailed = Boolean(
    statusMessage &&
      /\b(expire|expired|ended|timed out|cancel|cancelled|deny|denied|fail|failed|could not be completed)\b/i.test(
        statusMessage
      )
  );
  const isPaymentExpired = Boolean(
    payment && !confirmed && (qrisSeconds <= 0 || isStatusExpiredOrFailed)
  );
  const isInvoiceReady = Boolean(
    payment && !charging && !confirmed && !isPaymentExpired
  );

  const handleCheckStatusClick = useCallback(async () => {
    if (busy || isChecking || confirmed || hasSettledRef.current) return;
    setIsChecking(true);
    try {
      await onCheckStatus();
    } finally {
      setIsChecking(false);
    }
  }, [busy, isChecking, confirmed, onCheckStatus]);

  const handleQuickDemoPayClick = useCallback(async () => {
    if (busy || quickPayLockRef.current || confirmed || hasSettledRef.current) {
      return;
    }
    quickPayLockRef.current = true;
    try {
      await onInstantBackupPay();
    } finally {
      quickPayLockRef.current = false;
    }
  }, [busy, confirmed, onInstantBackupPay]);

  const simulatorCopyFields = payment
    ? getMidtransSimulatorCopyPayload(payment)
    : [];
  const qrisCopyField = isQris ? simulatorCopyFields[0] ?? null : null;

  function copyValue(key: string, value: string, stripWhitespace = false) {
    const text = stripWhitespace ? value.replace(/\s+/g, "") : value.trim();
    if (typeof navigator !== "undefined" && navigator.clipboard && text) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }

  const dismissCancelPrompt = useCallback(() => {
    setCancelPromptOpen(false);
    setCancelPromptOrderId(null);
  }, []);

  const handleBeforeClose = useCallback(
    (trigger: BottomSheetCloseTrigger = "button") => {
      if (confirmed) return true;
      if (charging) {
        dismissCancelPrompt();
        return false;
      }
      if (isInvoiceReady && payment) {
        if (trigger === "backdrop" || trigger === "swipe") {
          return false;
        }
        setCancelPromptOrderId(payment.orderId);
        setCancelPromptOpen(true);
        return false;
      }
      return true;
    },
    [confirmed, charging, isInvoiceReady, payment, dismissCancelPrompt]
  );

  const sheetTitle = confirmed
    ? tr("Payment Confirmed", "Pembayaran Dikonfirmasi")
    : !payment
      ? tr("Preparing Payment", "Menyiapkan Pembayaran")
      : isPaymentExpired
        ? tr("Payment Window Ended", "Batas Pembayaran Berakhir")
        : isQris
          ? tr("Scan QRIS", "Pindai QRIS")
          : isMandiri
            ? "Mandiri Bill Payment"
            : `${activeBank} Virtual Account`;

  const methodDisplay = isQris
    ? tr("QRIS Instant", "QRIS Instan")
    : isMandiri
      ? "Mandiri Bill Payment"
      : `${activeBank} Virtual Account`;

  const qrSrc =
    payment?.qrUrl && failedQrOrderId !== payment.orderId
      ? payment.qrUrl
      : "/demo/qris-dynamic.svg";

  const showCancelOverlay =
    open &&
    cancelPromptOpen &&
    isInvoiceReady &&
    Boolean(payment?.orderId) &&
    cancelPromptOrderId === payment?.orderId;
  useBodyScrollLock(showCancelOverlay);

  return (
    <>
    <FloatingBottomSheet
      open={open}
      onClose={confirmed ? handleNavigateOnce : onClose}
      onBeforeClose={handleBeforeClose}
      disableClose={charging || backupSubmitting || checkingStatus}
      title={sheetTitle}
      ariaLabel={sheetTitle}
      footer={
        confirmed ? (
          <div className="space-y-2">
            {stage === "REPAIR_BALANCE" && (
              <p
                data-testid="stage2-countdown-note"
                className="text-center text-[12px] font-semibold text-[var(--text-secondary)]"
              >
                {tr(
                  `Continuing to repair tracker in ${Math.max(1, redirectSeconds)}s...`,
                  `Melanjutkan ke pelacakan perbaikan dalam ${Math.max(1, redirectSeconds)} dtk...`
                )}
              </p>
            )}
            <button
              type="button"
              onClick={handleNavigateOnce}
              data-testid="payment-confirmed-continue-btn"
              className="tm-tactile active:scale-[0.97] flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white"
            >
              {stage === "REPAIR_BALANCE"
                ? tr("Continue Now", "Lanjutkan Sekarang")
                : confirmedCtaLabel}
            </button>
          </div>
        ) : !charge ? null : isPaymentExpired ? (
          <div className="space-y-2">
            <button
              type="button"
              data-testid="midtrans-retry-expired-btn"
              disabled={charging}
              onClick={onRetryCharge}
              className="tm-tactile active:scale-[0.97] flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white disabled:opacity-60"
            >
              <RefreshCw
                size={15}
                strokeWidth={2}
                className={charging ? "animate-spin" : ""}
              />
              <span>
                {charging
                  ? tr("Creating New Payment...", "Membuat Pembayaran Baru...")
                  : isQris
                    ? tr("Create New QRIS Payment", "Buat QRIS Baru")
                    : tr("Create New Payment", "Buat Pembayaran Baru")}
              </span>
            </button>
            {onSwitchPaymentMethod && (
              <button
                type="button"
                disabled={charging}
                onClick={onSwitchPaymentMethod}
                className="flex h-10 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
              >
                {tr("Switch Payment Method", "Ganti Metode Pembayaran")}
              </button>
            )}
          </div>
        ) : isDemoFastPath ? (
          onSwitchPaymentMethod ? (
            <button
              type="button"
              disabled={busy}
              onClick={onSwitchPaymentMethod}
              className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
            >
              {tr("Switch Payment Method", "Ganti Metode Pembayaran")}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
            >
              {tr("Close", "Tutup")}
            </button>
          )
        ) : (
          <button
            type="button"
            disabled={busy || confirmed}
            onClick={() => void handleCheckStatusClick()}
            className="tm-tactile active:scale-[0.97] flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              strokeWidth={2}
              className={checkingStatus || isChecking ? "animate-spin" : ""}
            />
            <span>
              {checkingStatus || isChecking
                ? tr("Checking Status...", "Memeriksa Status...")
                : tr("Check Payment Status", "Cek Status Pembayaran")}
            </span>
          </button>
        )
      }
    >
      {confirmed ? (
        <CredConfirmationView
          title={tr("Payment Confirmed", "Pembayaran Dikonfirmasi")}
          amountLabel={formatRupiahLocale(locale, resolvedAmount)}
          subtitle={
            stage === "ONLINE_CONSULT"
              ? tr("Paid. Connecting you to an available specialist now.", "Lunas. Menghubungkan Anda ke teknisi yang tersedia.")
              : stage === "INSPECTION_FEE"
                ? tr("Held with payment protection until inspection and repair are confirmed.", "Ditahan terlindungi sampai pengecekan dan perbaikan dikonfirmasi.")
                : tr("Repair balance held with payment protection until you confirm completion.", "Sisa biaya perbaikan ditahan terlindungi sampai Anda konfirmasi selesai.")
          }
          receiptMeta={[
            ...(payment?.orderId
              ? [{ label: tr("Order ID", "ID Pesanan"), value: payment.orderId }]
              : []),
            { label: tr("Method", "Metode"), value: methodDisplay },
            ...(stage === "ONLINE_CONSULT"
              ? [
                  { label: tr("Service", "Layanan"), value: t("service.onlineConsultName") },
                  { label: tr("Credit", "Potongan"), value: tr("Rp 15,000 toward on-site visit", "Rp 15.000 untuk kunjungan teknisi") },
                ]
              : [
                  { label: tr("Technician", "Teknisi"), value: technicianName },
                  { label: tr("Protection", "Perlindungan"), value: tr("2-Stage Payment Protection", "Perlindungan Pembayaran 2 Tahap") },
                ]),
          ]}
        />
      ) : charging && !charge ? (
        <div className="py-6">
          <ToolParadeLoader
            size="sm"
            label={tr("Preparing payment...", "Menyiapkan pembayaran...")}
            sublabel={tr("Setting up your protected payment invoice", "Membuat tagihan pembayaran terlindungi Anda")}
          />
        </div>
      ) : chargeError && !charge ? (
        <div className="space-y-3 py-2 text-left">
          <div className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12.5px] font-semibold text-[var(--danger-title)]">
            <AlertTriangle
              size={16}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0"
            />
            <span>{chargeError}</span>
          </div>
          <button
            type="button"
            onClick={onRetryCharge}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-inverse)] px-4 font-display text-[13.5px] font-bold text-[var(--text-on-inverse)]"
          >
            <RefreshCw size={14} strokeWidth={2} />
            <span>{tr("Try Again", "Coba Lagi")}</span>
          </button>
        </div>
      ) : payment && isPaymentExpired ? (
        <div
          data-testid="midtrans-payment-expired"
          className="space-y-3 py-1 text-left"
        >
          <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--warning-fg)]">
                <Clock size={16} strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-[15px] font-extrabold text-[var(--warning-title)]">
                  {tr("This payment window has ended", "Waktu pembayaran ini sudah habis")}
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                  {isQris
                    ? tr(
                        "The payment timer reached 00:00, so this QRIS code is no longer active. Create a new payment below to get a fresh code, or switch your payment method.",
                        "Waktu pembayaran mencapai 00:00 sehingga kode QRIS ini tidak lagi aktif. Buat pembayaran baru di bawah untuk kode baru, atau ganti metode pembayaran."
                      )
                    : tr(
                        "The payment timer reached 00:00, so this Virtual Account invoice is no longer active. Create a new payment below to continue, or switch your payment method.",
                        "Waktu pembayaran mencapai 00:00 sehingga tagihan Virtual Account ini tidak lagi aktif. Buat pembayaran baru di bawah untuk melanjutkan, atau ganti metode pembayaran."
                      )}
                </p>
              </div>
            </div>
          </div>

          {isStatusExpiredOrFailed && qrisSeconds > 0 && statusMessage && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[12px] font-medium text-[var(--text-secondary)]">
              {statusMessage}
            </div>
          )}

          <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-secondary)]">{tr("Amount", "Nominal")}</span>
              <span className="font-display font-extrabold text-[var(--text-primary)]">
                {formatRupiahLocale(locale, resolvedAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-secondary)]">{tr("Previous Method", "Metode Sebelumnya")}</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {methodDisplay}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-secondary)]">{tr("Order ID", "ID Pesanan")}</span>
              <span className="truncate font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                {payment.orderId}
              </span>
            </div>
          </div>
        </div>
      ) : payment ? (
        <div className="space-y-3">
          {isQris ? (
            <div className="space-y-3">
              <div className="flex flex-col items-center text-center">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                    {tr("Scan with GoPay, OVO, Dana, or m-Banking", "Scan dengan GoPay, OVO, Dana, atau m-Banking")}
                  </span>
                  {isDemoFastPath && (
                    <span
                      data-testid="demo-payment-badge"
                      className="inline-flex items-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-primary)]"
                    >
                      {tr("Demo Simulation", "Simulasi Demo")}
                    </span>
                  )}
                </div>

                {/* CRITICAL: QR Code box MUST stay pure #FFFFFF with quiet-zone padding in Dark Mode */}
                <div
                  data-testid="qris-white-box"
                  style={{ backgroundColor: "#FFFFFF" }}
                  className="tm-plasma-hero qris-safe-surface mt-2.5 flex h-[176px] w-[176px] items-center justify-center rounded-xl border border-[#E6E1DE] bg-white p-3"
                >
                  <img
                    key={payment.orderId}
                    src={qrSrc}
                    alt="QRIS code"
                    width={150}
                    height={150}
                    onError={() => setFailedQrOrderId(payment.orderId)}
                    className="h-[150px] w-[150px] object-contain"
                  />
                </div>

                <div className="mt-2.5 font-display text-[22px] font-extrabold text-[var(--text-primary)]">
                  {formatRupiahLocale(locale, resolvedAmount)}
                </div>

                <div className="mt-1 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--accent-tint)] px-3 text-center text-[11.5px] font-bold text-[var(--accent-primary)]">
                  <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                  <span>{tr("Expires in", "Berlaku")} {formatCountdown(qrisSeconds)}</span>
                </div>

                {isDemoFastPath && (
                  <button
                    type="button"
                    data-testid="demo-quick-pay-btn"
                    disabled={busy || confirmed}
                    onClick={() => void handleQuickDemoPayClick()}
                    className="tm-tactile active:scale-[0.97] mt-3 inline-flex h-10 w-full max-w-[260px] items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13px] font-bold text-white transition-opacity disabled:opacity-60"
                  >
                    {backupSubmitting ? (
                      <RefreshCw size={14} strokeWidth={2} className="animate-spin shrink-0" />
                    ) : (
                      <Zap size={14} strokeWidth={2.1} className="shrink-0" />
                    )}
                    <span>
                      {backupSubmitting
                        ? tr("Processing Payment...", "Memproses Pembayaran...")
                        : tr("Quick Demo Pay", "Simulasi Bayar Cepat")}
                    </span>
                  </button>
                )}
              </div>

              {!isDemoFastPath && qrisCopyField && (
                <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        {qrisCopyField.label}
                      </div>
                      <div className="truncate font-mono text-[11.5px] font-semibold text-[var(--text-primary)]">
                        {qrisCopyField.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyValue(
                          qrisCopyField.key,
                          qrisCopyField.value,
                          qrisCopyField.stripWhitespace
                        )
                      }
                      className="tm-tactile inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[11.5px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      {copiedKey === qrisCopyField.key ? (
                        <Check
                          size={12}
                          strokeWidth={2.2}
                          className="text-[var(--success-fg)]"
                        />
                      ) : (
                        <Copy size={12} strokeWidth={1.75} />
                      )}
                      <span>
                        {copiedKey === qrisCopyField.key
                          ? tr("Copied", "Disalin")
                          : qrisCopyField.buttonLabel}
                      </span>
                    </button>
                  </div>
                  <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                    {tr(
                      "Each QRIS code can only be paid once. If already paid, tap Check Payment Status.",
                      "Setiap kode QRIS hanya bisa dibayar satu kali. Jika sudah dibayar, ketuk Cek Status Pembayaran."
                    )}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  {tr("Virtual Account bank", "Bank Virtual Account")}
                </span>
                {isDemoFastPath ? (
                  <span
                    data-testid="demo-payment-badge"
                    className="inline-flex items-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-primary)]"
                  >
                    {tr("Demo Simulation", "Simulasi Demo")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                    <Lock size={10} strokeWidth={2} />
                    <span>{tr("Locked while invoice active", "Terkunci selama tagihan aktif")}</span>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {VA_BANKS.map((bank) => {
                  const active = bank.id === activeBank;
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      disabled={isDemoFastPath ? busy : true}
                      onClick={() => onChangeBank(bank.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center text-[11px] font-bold transition-all disabled:cursor-not-allowed ${
                        active
                          ? "border-[1.5px] border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                          : isDemoFastPath
                            ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] opacity-55"
                      }`}
                    >
                      <BankLogo bank={bank.id} />
                      <span>{bank.label}</span>
                    </button>
                  );
                })}
              </div>

              {isMandiri ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        Mandiri Biller Code
                      </div>
                      <div className="truncate font-display text-[15px] font-extrabold tracking-wide text-[var(--text-primary)]">
                        {payment.billerCode || "70012"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyValue(
                          "billerCode",
                          payment.billerCode || "70012",
                          true
                        )
                      }
                      className="tm-tactile inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      {copiedKey === "billerCode" ? (
                        <Check
                          size={12}
                          strokeWidth={2.2}
                          className="text-[var(--success-fg)]"
                        />
                      ) : (
                        <Copy size={12} strokeWidth={1.75} />
                      )}
                      <span>
                        {copiedKey === "billerCode" ? tr("Copied", "Disalin") : tr("Copy", "Salin")}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        Mandiri Bill Key
                      </div>
                      <div className="truncate font-display text-[15px] font-extrabold tracking-wide text-[var(--text-primary)]">
                        {payment.billKey || "-"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyValue("billKey", payment.billKey || "", true)
                      }
                      className="tm-tactile inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      {copiedKey === "billKey" ? (
                        <Check
                          size={12}
                          strokeWidth={2.2}
                          className="text-[var(--success-fg)]"
                        />
                      ) : (
                        <Copy size={12} strokeWidth={1.75} />
                      )}
                      <span>{copiedKey === "billKey" ? tr("Copied", "Disalin") : tr("Copy", "Salin")}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      {activeBank} Virtual Account
                    </div>
                    <div className="truncate font-display text-[15px] font-extrabold tracking-wide text-[var(--text-primary)]">
                      {payment.vaNumber || "-"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyValue("vaNumber", payment.vaNumber || "", true)
                    }
                    className="tm-tactile inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {copiedKey === "vaNumber" ? (
                      <Check
                        size={12}
                        strokeWidth={2.2}
                        className="text-[var(--success-fg)]"
                      />
                    ) : (
                      <Copy size={12} strokeWidth={1.75} />
                    )}
                    <span>
                      {copiedKey === "vaNumber" ? tr("Copied", "Disalin") : tr("Copy VA", "Salin VA")}
                    </span>
                  </button>
                </div>
              )}

              {isDemoFastPath && (
                <button
                  type="button"
                  data-testid="demo-quick-pay-btn"
                  disabled={busy || confirmed}
                  onClick={() => void handleQuickDemoPayClick()}
                  className="tm-tactile active:scale-[0.97] flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13px] font-bold text-white transition-opacity disabled:opacity-60"
                >
                  {backupSubmitting ? (
                    <RefreshCw size={14} strokeWidth={2} className="animate-spin shrink-0" />
                  ) : (
                    <Zap size={14} strokeWidth={2.1} className="shrink-0" />
                  )}
                  <span>
                    {backupSubmitting
                      ? tr("Processing Payment...", "Memproses Pembayaran...")
                      : tr("Quick Demo Pay", "Simulasi Bayar Cepat")}
                  </span>
                </button>
              )}

              <div className="flex items-center justify-between border-t border-[var(--border-divider)] pt-2.5 text-[13px]">
                <span className="text-[var(--text-secondary)]">{tr("Amount Due", "Total Bayar")}</span>
                <span className="font-display text-[19px] font-extrabold text-[var(--text-primary)]">
                  {formatRupiahLocale(locale, resolvedAmount)}
                </span>
              </div>
              <div className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--accent-tint)] px-3 text-[11.5px] font-bold text-[var(--accent-primary)]">
                <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                <span>{tr("Expires in", "Berlaku")} {formatCountdown(qrisSeconds)}</span>
              </div>
            </div>
          )}

          {/* Simulator Helper Panel */}
          {isSandbox && (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[var(--text-primary)]">
                  {tr("Test Payment Simulator", "Simulator Pembayaran Uji")}
                </span>
                <a
                  href={payment.simulatorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 text-[11.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
                >
                  <span>{tr("Open Midtrans Simulator", "Buka Simulator Midtrans")}</span>
                  <ExternalLink size={12} strokeWidth={1.85} className="shrink-0" />
                </a>
              </div>
              <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                {tr(
                  "Finish the payment in Midtrans Simulator, then tap Check Payment Status below.",
                  "Selesaikan pembayaran di Simulator Midtrans, lalu ketuk Cek Status Pembayaran di bawah."
                )}
              </p>
            </div>
          )}

          {statusMessage && (
            <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] px-3 py-2 text-left text-[11.5px] font-semibold text-[var(--warning-fg)]">
              {statusMessage}
            </div>
          )}

          {/* Secondary Reference: Order ID */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-divider)] bg-[var(--bg-card)] px-3 py-2 text-left">
            <div className="min-w-0">
              <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                {tr("Order ID:", "ID Pesanan:")}{" "}
              </span>
              <span className="truncate font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                {payment.orderId}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyValue("orderId", payment.orderId, true)}
              aria-label="Copy Order ID"
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
            >
              {copiedKey === "orderId" ? (
                <Check size={11} strokeWidth={2.2} className="text-[var(--success-fg)]" />
              ) : (
                <Copy size={11} strokeWidth={1.75} />
              )}
              <span>{copiedKey === "orderId" ? tr("Copied", "Disalin") : tr("Copy", "Salin")}</span>
            </button>
          </div>

          {!isSandbox && (
            <p className="text-center text-[11.5px] text-[var(--text-secondary)]">
              {tr(
                "Your payment stays held until you confirm completion.",
                "Pembayaran Anda ditahan hingga Anda mengonfirmasi pekerjaan selesai."
              )}
            </p>
          )}
        </div>
      ) : null}
    </FloatingBottomSheet>

    {/* Top-Most Cancel Confirmation Overlay (z-[120]) */}
    {showCancelOverlay && (
      <div
        data-i18n-native="true"
        data-testid="payment-cancel-overlay"
        role="alertdialog"
        aria-modal="true"
        aria-label={tr("Why are you cancelling?", "Kenapa Anda membatalkan?")}
        className="fixed inset-y-0 left-1/2 z-[120] flex w-full max-w-[var(--tm-shell-w)] -translate-x-1/2 items-center justify-center px-5"
      >
        <button
          type="button"
          aria-label={tr("Continue paying", "Lanjutkan pembayaran")}
          onClick={dismissCancelPrompt}
          className="absolute inset-0 z-0 cursor-default touch-none overscroll-contain bg-black/65"
        />
        <div className="relative z-10 max-h-[85dvh] w-full space-y-3 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left shadow-xl">
          <div>
            <h3 className="font-display text-[16px] font-extrabold text-[var(--text-primary)]">
              {tr("Why are you cancelling?", "Kenapa Anda membatalkan?")}
            </h3>
            <p className="mt-1 text-[12px] leading-snug text-[var(--text-secondary)]">
              {tr(
                "Your payment is still pending. Choose what you would like to do next.",
                "Pembayaran Anda masih menunggu. Pilih langkah selanjutnya."
              )}
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                dismissCancelPrompt();
                if (onSwitchPaymentMethod) {
                  onSwitchPaymentMethod();
                } else {
                  onClose();
                }
              }}
              className="tm-tactile flex w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <ArrowLeftRight
                size={15}
                strokeWidth={1.85}
                className="shrink-0 text-[var(--accent-primary)]"
              />
              <span>{tr("Switch payment method", "Ganti metode pembayaran")}</span>
            </button>

            {allowChangeTech && stage !== "ONLINE_CONSULT" && (
              <button
                type="button"
                onClick={() => {
                  dismissCancelPrompt();
                  if (onChangeTechnician) {
                    onChangeTechnician();
                  } else {
                    onClose();
                  }
                }}
                className="tm-tactile flex w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <CalendarClock
                  size={15}
                  strokeWidth={1.85}
                  className="shrink-0 text-[var(--text-secondary)]"
                />
                <span>{tr("Change technician or schedule", "Ganti teknisi atau jadwal")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                dismissCancelPrompt();
                if (onCancelToBookings) {
                  onCancelToBookings();
                } else {
                  onClose();
                }
              }}
              className="tm-tactile flex w-full items-center gap-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-left text-[12.5px] font-bold text-[var(--danger-fg)] transition-opacity hover:opacity-90"
            >
              <XCircle size={15} strokeWidth={1.85} className="shrink-0" />
              <span>
                {stage === "ONLINE_CONSULT"
                  ? tr("Cancel payment", "Batalkan pembayaran")
                  : tr("Cancel and return to bookings", "Batalkan dan kembali ke pesanan")}
              </span>
            </button>

            <button
              type="button"
              onClick={dismissCancelPrompt}
              className="tm-tactile flex h-10 w-full items-center justify-center rounded-xl bg-[var(--bg-inverse)] px-3.5 font-display text-[13px] font-bold text-[var(--text-on-inverse)]"
            >
              {tr("Continue paying", "Lanjutkan pembayaran")}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
