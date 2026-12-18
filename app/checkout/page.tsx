"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  FileText,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { HomeownerStepIndicator } from "@/components/HomeownerStepIndicator";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import { UserAvatar } from "@/components/UserAvatar";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import {
  formatRupiahLocale,
  localizeSlotLabel,
  localizeSpecialty,
} from "@/lib/demoLocalization";
import {
  MidtransPaymentSheet,
  type MidtransChargeBundle,
} from "@/components/MidtransPaymentSheet";
import {
  buildInstantDemoCharge,
  isDemoAccountSession,
} from "@/lib/demoPaymentFastPath";
import {
  ONLINE_CONSULT_FEE_IDR,
  canUseOnlineConsult,
  computeStage1InspectionAmount,
} from "@/lib/consultSafety";
import { CHECKOUT_DRAFT_STORAGE_KEY } from "@/lib/bookingRoutes";
import type { PaymentGatewayMethod, PaymentVaBank } from "@/types/database";

interface CheckoutDraftRecord {
  bookingId: string | null;
  nonce: string;
  technicianId: string;
  slotId: string;
  updatedAt: number;
}

function CheckoutPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t, tr } = useLanguage();
  const carryReportMode = searchParams.get("carryReport") === "1";
  const rawConsultCredit = Number(searchParams.get("consultCredit") || 0);
  const queryRequestId = searchParams.get("requestId")?.trim() || null;
  const {
    authUser,
    hydrated,
    liveBookings,
    serviceRequestId,
    setServiceRequestId,
    authFetch,
    selectedTechId,
    selectedTechName,
    selectedTechInitials,
    selectedTechAvatarUrl,
    selectedTechSpecialty,
    selectedSlotId,
    selectedSlotLabel,
    triageResult,
    userLocation,
    paymentMethod,
    setPaymentMethod,
    selectedVaBank,
    setSelectedVaBank,
    qrisSeconds,
    resetQrisTimer,
    ensureBookingForCheckout,
    initiateMidtransCharge,
    checkMidtransPaymentStatus,
    confirmInstantEscrowBackup,
    refreshBookings,
    cancelUnpaidBooking,
  } = useDemoApp();

  const isDemoSession = isDemoAccountSession(authUser);
  const effectiveRequestId = queryRequestId || serviceRequestId;
  const [serverCreditEligible, setServerCreditEligible] = useState<boolean | null>(
    null
  );

  useEffect(() => {
    if (queryRequestId && queryRequestId !== serviceRequestId) {
      setServiceRequestId(queryRequestId);
    }
  }, [queryRequestId, serviceRequestId, setServiceRequestId]);

  useEffect(() => {
    if (!effectiveRequestId) return;
    let active = true;
    authFetch(
      `/api/online-consult?requestId=${encodeURIComponent(effectiveRequestId)}`,
      { cache: "no-store" }
    )
      .then((res) => res.json().catch(() => null))
      .then((json: { ok?: boolean; data?: { credit_eligible?: boolean } } | null) => {
        if (!active) return;
        if (json?.ok && typeof json.data?.credit_eligible === "boolean") {
          setServerCreditEligible(json.data.credit_eligible);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authFetch, effectiveRequestId]);

  const hasConsultCredit =
    serverCreditEligible !== null
      ? serverCreditEligible
      : rawConsultCredit === ONLINE_CONSULT_FEE_IDR &&
        canUseOnlineConsult(triageResult).allowed;
  const stage1Pricing = computeStage1InspectionAmount(
    hasConsultCredit ? ONLINE_CONSULT_FEE_IDR : 0
  );
  const [checkoutNonce, setCheckoutNonce] = useState(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  );

  const [sheetOpen, setSheetOpen] = useState(false);
  const [checkoutBookingId, setCheckoutBookingId] = useState<string | null>(
    null
  );
  const [charge, setCharge] = useState<MidtransChargeBundle | null>(null);
  const [charging, setCharging] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [backupSubmitting, setBackupSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    isSlotConflict: boolean;
  } | null>(null);

  const idempotencyRef = useRef<{
    signature: string;
    key: string;
  } | null>(null);

  const currentSignature = `${selectedTechId}:${selectedSlotId}:${carryReportMode ? "carry" : "std"}:${stage1Pricing.consultCredit}:${checkoutNonce}`;
  function getAttemptIdempotencyKey(): string {
    if (
      !idempotencyRef.current ||
      idempotencyRef.current.signature !== currentSignature
    ) {
      const uuid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Math.random().toString(36).slice(2)}-${Math.random()
              .toString(36)
              .slice(2)}`;
      idempotencyRef.current = {
        signature: currentSignature,
        key: carryReportMode ? `chk-carry-${uuid}` : `chk-${uuid}`,
      };
    }
    return idempotencyRef.current.key;
  }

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

  const storageKey = checkoutBookingId
    ? `toolmate_active_charge_${checkoutBookingId}_INSPECTION_FEE`
    : null;

  useEffect(() => {
    if (!storageKey || !isInvoiceExpired) return;
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  }, [storageKey, isInvoiceExpired]);

  const persistCheckoutDraft = useCallback(
    (bookingId: string | null, nonce: string) => {
      try {
        const payload: CheckoutDraftRecord = {
          bookingId,
          nonce,
          technicianId: selectedTechId,
          slotId: selectedSlotId,
          updatedAt: Date.now(),
        };
        window.sessionStorage.setItem(
          CHECKOUT_DRAFT_STORAGE_KEY,
          JSON.stringify(payload)
        );
      } catch {
        // Ignore storage errors
      }
    },
    [selectedTechId, selectedSlotId]
  );

  function clearCheckoutDraft() {
    try {
      window.sessionStorage.removeItem(CHECKOUT_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  useEffect(() => {
    if (!hydrated) return;
    void refreshBookings("homeowner", { silent: true });
  }, [hydrated, refreshBookings]);

  // Restore checkoutBookingId & nonce across F5 reloads to avoid self-409 slot conflicts
  useEffect(() => {
    if (!hydrated || confirmed || !selectedTechId || !selectedSlotId) return;
    let cancelled = false;

    const isUnpaidWaitingMatch = (b: (typeof liveBookings)[number]) => {
      if (
        b.technician_id !== selectedTechId ||
        b.slot_id !== selectedSlotId ||
        b.status !== "WAITING_TECH"
      ) {
        return false;
      }
      const paidStage1 = b.escrow_transactions?.some(
        (tx) =>
          tx.stage === "INSPECTION_FEE" &&
          (tx.status === "HELD_IN_ESCROW" || tx.status === "PAID_OUT")
      );
      return !paidStage1;
    };

    const serverMatch = liveBookings.find(isUnpaidWaitingMatch) ?? null;

    let restoredBookingId: string | null = null;
    let restoredNonce: string | null = null;

    try {
      const raw = window.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Partial<CheckoutDraftRecord>;
        const isFresh =
          typeof draft.updatedAt === "number" &&
          Date.now() - draft.updatedAt < 30 * 60 * 1000;
        const matchesSelection =
          draft.technicianId === selectedTechId &&
          draft.slotId === selectedSlotId;
        const draftServerRow = draft.bookingId
          ? liveBookings.find((b) => b.id === draft.bookingId) ?? null
          : null;
        const draftBookingStillActiveUnpaid =
          !draftServerRow || isUnpaidWaitingMatch(draftServerRow);

        if (isFresh && matchesSelection && draftBookingStillActiveUnpaid) {
          if (typeof draft.bookingId === "string" && draft.bookingId) {
            restoredBookingId = draft.bookingId;
          }
          if (typeof draft.nonce === "string" && draft.nonce) {
            restoredNonce = draft.nonce;
          }
        } else {
          window.sessionStorage.removeItem(CHECKOUT_DRAFT_STORAGE_KEY);
        }
      }
    } catch {
      // Ignore storage errors
    }

    if (!restoredBookingId && serverMatch) {
      restoredBookingId = serverMatch.id;
    }

    if (restoredBookingId) {
      const nextBookingId = restoredBookingId;
      const nextNonce = restoredNonce;
      Promise.resolve().then(() => {
        if (cancelled) return;
        if (checkoutBookingId !== nextBookingId) {
          setCheckoutBookingId(nextBookingId);
        }
        if (nextNonce && checkoutNonce !== nextNonce) {
          setCheckoutNonce(nextNonce);
        }
        persistCheckoutDraft(nextBookingId, nextNonce || checkoutNonce);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [
    hydrated,
    confirmed,
    selectedTechId,
    selectedSlotId,
    liveBookings,
    checkoutBookingId,
    checkoutNonce,
    persistCheckoutDraft,
  ]);

  useEffect(() => {
    if (!storageKey || charge || confirmed) return;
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
  }, [storageKey, charge, confirmed, setPaymentMethod, setSelectedVaBank]);

  function clearPersistedCharge() {
    if (!storageKey) return;
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  }

  function isAlreadyPaidResponse(code?: string, error?: string): boolean {
    if (code === "STAGE_ALREADY_PAID" || code === "INSPECTION_ALREADY_PAID") {
      return true;
    }
    return Boolean(error && /already\s+(been\s+)?paid/i.test(error));
  }

  function handleAlreadyPaidRedirect() {
    idempotencyRef.current = null;
    clearPersistedCharge();
    clearCheckoutDraft();
    setChargeError(null);
    setStatusMessage(
      "This booking is already paid. Taking you to your booking..."
    );
    window.setTimeout(() => {
      router.push("/bookings");
    }, 650);
  }

  const chargingRef = useRef(false);

  async function runChargeFlow(
    existingBookingId: string | null,
    method: PaymentGatewayMethod,
    bank: PaymentVaBank
  ) {
    if (chargingRef.current) return;
    chargingRef.current = true;
    setCharging(true);
    setChargeError(null);
    setStatusMessage(null);

    try {
      let bookingId = existingBookingId;
      if (!bookingId) {
        const bookingRes = await ensureBookingForCheckout({
          idempotencyKey: getAttemptIdempotencyKey(),
          consultCreditIdr: stage1Pricing.consultCredit,
          forceNewRequest: carryReportMode,
          requestIdOverride: effectiveRequestId,
        });
        if (!bookingRes.ok || !bookingRes.data) {
          const isConflict =
            bookingRes.code === "SLOT_ALREADY_BOOKED" ||
            bookingRes.code === "SLOT_LOCKED" ||
            bookingRes.code === "SLOT_UNAVAILABLE";
          if (isConflict) {
            idempotencyRef.current = null;
          }
          setSheetOpen(false);
          setErrorBanner({
            message:
              bookingRes.error ||
              "Unable to reserve this time slot. Please choose another slot.",
            isSlotConflict: isConflict,
          });
          return;
        }
        bookingId = bookingRes.data.id;
        setCheckoutBookingId(bookingId);
        persistCheckoutDraft(bookingId, checkoutNonce);
      }

      const chargeRes = await initiateMidtransCharge({
        bookingId,
        stage: "INSPECTION_FEE",
        method,
        bank: method === "VA" ? bank : undefined,
        consultCreditIdr: stage1Pricing.consultCredit,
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
          `toolmate_active_charge_${bookingId}_INSPECTION_FEE`,
          JSON.stringify({
            charge: chargeRes.data,
            createdAtMs: Date.now(),
          })
        );
      } catch {
        // Ignore storage errors
      }
    } finally {
      chargingRef.current = false;
      setCharging(false);
    }
  }

  function handleOpenPaymentSheet() {
    if (charging || chargingRef.current || backupSubmitting) return;
    if (confirmed) {
      router.push("/bookings");
      return;
    }
    setErrorBanner(null);
    if (isDemoSession) {
      settledRef.current = false;
      setConfirmed(false);
      setChargeError(null);
      setStatusMessage(null);
      setCharge(
        buildInstantDemoCharge({
          stage: "INSPECTION_FEE",
          method: gatewayMethod,
          bank: selectedVaBank,
          amount: stage1Pricing.payableAmount,
          referenceId: checkoutBookingId || selectedSlotId,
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
    void runChargeFlow(checkoutBookingId, gatewayMethod, selectedVaBank);
  }

  function handleChangeBank(bank: PaymentVaBank) {
    if (isDemoSession) {
      if (backupSubmitting || confirmed) return;
      setSelectedVaBank(bank);
      setCharge(
        buildInstantDemoCharge({
          stage: "INSPECTION_FEE",
          method: "VA",
          bank,
          amount: stage1Pricing.payableAmount,
          referenceId: checkoutBookingId || selectedSlotId,
        })
      );
      return;
    }
    if (paymentLocked) return;
    setSelectedVaBank(bank);
    if (checkoutBookingId && !charging) {
      void runChargeFlow(checkoutBookingId, "VA", bank);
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
        stage: "INSPECTION_FEE",
        bookingId: checkoutBookingId ?? undefined,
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
        idempotencyRef.current = null;
        clearPersistedCharge();
        clearCheckoutDraft();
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
    if (chargingRef.current || backupSubmitting || confirmed) return;
    chargingRef.current = true;
    setBackupSubmitting(true);
    setStatusMessage(null);
    try {
      let bookingId = checkoutBookingId;
      if (!bookingId) {
        const bookingRes = await ensureBookingForCheckout({
          idempotencyKey: getAttemptIdempotencyKey(),
          consultCreditIdr: stage1Pricing.consultCredit,
          forceNewRequest: carryReportMode,
          requestIdOverride: effectiveRequestId,
        });
        if (!bookingRes.ok || !bookingRes.data) {
          setStatusMessage(
            bookingRes.error || "Unable to reserve this time slot."
          );
          return;
        }
        bookingId = bookingRes.data.id;
        setCheckoutBookingId(bookingId);
        persistCheckoutDraft(bookingId, checkoutNonce);
      }
      setSheetOpen(true);
      const res = await confirmInstantEscrowBackup({
        bookingId,
        stage: "INSPECTION_FEE",
        method: gatewayMethod,
        bank: selectedVaBank,
        consultCreditIdr: stage1Pricing.consultCredit,
      });
      if (!res.ok) {
        if (isAlreadyPaidResponse(res.code, res.error)) {
          handleAlreadyPaidRedirect();
          return;
        }
        setStatusMessage(res.error || "Unable to confirm protected payment.");
        return;
      }
      idempotencyRef.current = null;
      clearPersistedCharge();
      clearCheckoutDraft();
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

  async function handleCancelPendingCheckout(
    destination: "/technicians" | "/bookings"
  ) {
    if (checkoutBookingId) {
      const res = await cancelUnpaidBooking(checkoutBookingId);
      if (!res.ok && res.code === "ALREADY_PAID") {
        clearPersistedCharge();
        clearCheckoutDraft();
        setSheetOpen(false);
        router.push("/bookings");
        return;
      }
    }
    clearPersistedCharge();
    clearCheckoutDraft();
    idempotencyRef.current = null;
    settledRef.current = false;
    setCheckoutBookingId(null);
    setCharge(null);
    setChargeError(null);
    setStatusMessage(null);
    setSheetOpen(false);
    router.push(destination);
  }

  const backToTechHref = (() => {
    const p = new URLSearchParams();
    if (carryReportMode) p.set("carryReport", "1");
    if (hasConsultCredit) p.set("consultCredit", String(ONLINE_CONSULT_FEE_IDR));
    if (effectiveRequestId) p.set("requestId", effectiveRequestId);
    const qs = p.toString();
    return qs ? `/technicians?${qs}` : "/technicians";
  })();

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16"
    >
      {/* Top Row */}
      <div
        className={`flex items-center justify-between ${!authUser ? "pr-[84px]" : ""}`}
      >
        <Link
          href={backToTechHref}
          aria-label={tr("Back to technician picker", "Kembali ke pilih teknisi")}
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
      </div>

      <HomeownerStepIndicator currentStep={4} className="mt-3" />

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
        {tr("Booking Summary", "Ringkasan Pesanan")}
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Booking Summary */}
        <div className="space-y-3">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <UserAvatar
                  src={resolveTechnicianAvatarUrl(
                    selectedTechId,
                    selectedTechAvatarUrl
                  )}
                  name={selectedTechName}
                  initials={selectedTechInitials}
                  size="sm"
                  tone="dark"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {tr("Technician", "Teknisi")}
                  </div>
                  <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                    {selectedTechName} · {localizeSpecialty(locale, selectedTechSpecialty)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  <Calendar size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {tr("Schedule & Area", "Jadwal & Area")}
                  </div>
                  <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                    {localizeSlotLabel(locale, selectedSlotLabel)} · {userLocation.area}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  <FileText size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {tr("Attachment", "Lampiran")}
                  </div>
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    {stage1Pricing.consultCredit > 0
                      ? tr("Pre-Visit Job Brief + 1 Photo attached", "Ringkasan Tugas Pra-Kunjungan + 1 Foto terlampir")
                      : tr("Consultation Report + 1 Photo attached", "Laporan Konsultasi + 1 Foto terlampir")}
                  </div>
                </div>
              </div>
            </div>

            <div className="my-3 h-px bg-[var(--bg-muted)]" />

            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[var(--text-secondary)]">
                {tr("On-Site Inspection Fee", "Biaya Pengecekan di Lokasi")}
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {formatRupiahLocale(locale, 35000)}
              </span>
            </div>
            {stage1Pricing.consultCredit > 0 && (
              <div
                data-testid="checkout-consult-credit-row"
                className="mt-2 flex items-center justify-between rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-[12.5px] font-bold text-[var(--success-fg)]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} strokeWidth={2} className="shrink-0" />
                  <span>{tr("Online Tech Consultant Credit", "Potongan Konsultan Teknis Online")}</span>
                </span>
                <span>-{formatRupiahLocale(locale, 15000)}</span>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between">
              <span className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Total
              </span>
              <span
                data-testid="checkout-total-amount"
                className="font-display text-[18px] font-extrabold text-[var(--text-primary)]"
              >
                {formatRupiahLocale(locale, stage1Pricing.payableAmount)}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <EscrowLockBadge size="sm" />
              <p className="text-[12px] leading-snug text-[var(--text-secondary)]">
                {stage1Pricing.consultCredit > 0
                  ? tr(
                      "Your Rp 15,000 Online Tech Consultant fee is credited toward the Rp 35,000 inspection fee, so you pay Rp 20,000 now. If you approve the repair quote, the full Rp 35,000 still deducts from your repair total.",
                      "Biaya Konsultan Teknis Online Rp 15.000 langsung memotong biaya pengecekan Rp 35.000, sehingga Anda cukup bayar Rp 20.000 sekarang. Jika penawaran perbaikan disetujui, penuh Rp 35.000 tetap memotong total tagihan."
                    )
                  : tr(
                      "Held with Payment Protection. Deducts 100% from your repair quote when approved.",
                      "Ditahan lewat Perlindungan Pembayaran dan memotong 100% tagihan perbaikan saat disetujui."
                    )}
              </p>
            </div>
          </section>
        </div>

        {/* Payment Method Selector + Pay CTA */}
        <div className="space-y-3">
          <PaymentMethodSelector
            locked={paymentLocked}
            onCancelActiveInvoice={
              hasActiveInvoice
                ? () => handleResetActiveInvoice(false)
                : undefined
            }
          />

          {errorBanner && (
            <div className="space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-left text-[12.5px] text-[var(--danger-title)]">
              <div className="flex items-start gap-2 font-semibold">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--danger-fg)]"
                />
                <span>{errorBanner.message}</span>
              </div>
              {errorBanner.isSlotConflict && (
                <Link
                  href="/technicians"
                  className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[var(--danger-border)] bg-[var(--bg-card)] px-3 text-[12px] font-bold text-[var(--danger-fg)]"
                >
                  {tr("Choose Another Schedule", "Pilih Jadwal Lain")}
                </Link>
              )}
            </div>
          )}

          {/* Hard-cue highlight box directly above Pay CTA */}
          <div
            data-testid="checkout-fee-deduction-cue"
            className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-left"
          >
            <div className="flex items-center gap-2 text-[12.5px] font-extrabold text-[var(--success-fg)]">
              <CheckCircle2 size={15} strokeWidth={2.2} className="shrink-0" />
              <span>
                {tr(
                  "Rp 35,000 deducts 100% from your repair bill (not an extra fee)",
                  "Rp 35.000 memotong tagihan perbaikan 100% (bukan biaya tambahan)"
                )}
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-[11.5px] leading-snug text-[var(--text-primary)]">
              <li className="flex items-start gap-1.5">
                <span aria-hidden="true" className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[var(--success-fg)]" />
                <span>
                  {tr(
                    "If the technician declines or misses the 15-minute window, switch pros for free or cancel.",
                    "Jika teknisi menolak atau lewat 15 menit, pindah teknisi gratis atau batalkan."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span aria-hidden="true" className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[var(--success-fg)]" />
                <span>
                  {t("refund.originalMethodShort")}
                </span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={charging || backupSubmitting}
            onClick={handleOpenPaymentSheet}
            data-testid="checkout-pay-cta"
            className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[15px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {charging || backupSubmitting
              ? tr("Preparing payment...", "Menyiapkan pembayaran...")
              : hasActiveInvoice
                ? `${tr("Resume Payment", "Lanjutkan Pembayaran")} (${formatRupiahLocale(locale, stage1Pricing.payableAmount)})`
                : `${tr("Pay", "Bayar")} ${formatRupiahLocale(locale, stage1Pricing.payableAmount)}`}
          </button>
        </div>
      </div>

      {/* Stage 1 Midtrans Payment Sheet */}
      <MidtransPaymentSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        stage="INSPECTION_FEE"
        amount={stage1Pricing.payableAmount}
        technicianName={selectedTechName}
        qrisSeconds={qrisSeconds}
        charge={charge}
        charging={charging}
        chargeError={chargeError}
        selectedBank={selectedVaBank}
        onChangeBank={handleChangeBank}
        onRetryCharge={() => {
          if (isDemoSession) {
            setCharge(
              buildInstantDemoCharge({
                stage: "INSPECTION_FEE",
                method: gatewayMethod,
                bank: selectedVaBank,
                amount: stage1Pricing.payableAmount,
                referenceId: checkoutBookingId || selectedSlotId,
              })
            );
            resetQrisTimer();
            setStatusMessage(null);
            return;
          }
          void runChargeFlow(checkoutBookingId, gatewayMethod, selectedVaBank);
        }}
        onCheckStatus={handleCheckStatus}
        checkingStatus={checkingStatus}
        statusMessage={statusMessage}
        onInstantBackupPay={handleInstantBackupPay}
        backupSubmitting={backupSubmitting}
        confirmed={confirmed}
        confirmedCtaLabel={tr("View Booking", "Lihat Pesanan")}
        onConfirmedNavigate={() => router.push("/bookings")}
        onSwitchPaymentMethod={() => handleResetActiveInvoice(true)}
        onChangeTechnician={() => {
          void handleCancelPendingCheckout("/technicians");
        }}
        onCancelToBookings={() => {
          void handleCancelPendingCheckout("/bookings");
        }}
        isDemoMode={isDemoSession}
      />
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div data-i18n-native="true" className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16" />
      }
    >
      <CheckoutPageInner />
    </Suspense>
  );
}
