"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  FileText,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import {
  MidtransPaymentSheet,
  type MidtransChargeBundle,
} from "@/components/MidtransPaymentSheet";
import type { PaymentGatewayMethod, PaymentVaBank } from "@/types/database";

export default function CheckoutPage() {
  const router = useRouter();
  const {
    selectedTechId,
    selectedTechName,
    selectedTechInitials,
    selectedTechSpecialty,
    selectedSlotId,
    selectedSlotLabel,
    userLocation,
    paymentMethod,
    selectedVaBank,
    setSelectedVaBank,
    qrisSeconds,
    resetQrisTimer,
    ensureBookingForCheckout,
    initiateMidtransCharge,
    checkMidtransPaymentStatus,
    confirmInstantEscrowBackup,
  } = useDemoApp();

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

  const currentSignature = `${selectedTechId}:${selectedSlotId}`;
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
        key: `chk-${uuid}`,
      };
    }
    return idempotencyRef.current.key;
  }

  const gatewayMethod: PaymentGatewayMethod =
    paymentMethod === "qris" ? "QRIS" : "VA";

  function isAlreadyPaidResponse(code?: string, error?: string): boolean {
    if (code === "STAGE_ALREADY_PAID" || code === "INSPECTION_ALREADY_PAID") {
      return true;
    }
    return Boolean(error && /already\s+(been\s+)?paid/i.test(error));
  }

  function handleAlreadyPaidRedirect() {
    idempotencyRef.current = null;
    setChargeError(null);
    setStatusMessage(
      "This booking is already paid. Taking you to your booking..."
    );
    window.setTimeout(() => {
      router.push("/bookings");
    }, 650);
  }

  async function runChargeFlow(
    existingBookingId: string | null,
    method: PaymentGatewayMethod,
    bank: PaymentVaBank
  ) {
    setCharging(true);
    setChargeError(null);
    setStatusMessage(null);

    try {
      let bookingId = existingBookingId;
      if (!bookingId) {
        const bookingRes = await ensureBookingForCheckout({
          idempotencyKey: getAttemptIdempotencyKey(),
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
      }

      const chargeRes = await initiateMidtransCharge({
        bookingId,
        stage: "INSPECTION_FEE",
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

      setCharge(chargeRes.data);
      resetQrisTimer();
    } finally {
      setCharging(false);
    }
  }

  function handleOpenPaymentSheet() {
    if (confirmed) {
      router.push("/bookings");
      return;
    }
    setErrorBanner(null);
    setConfirmed(false);
    setCharge(null);
    setChargeError(null);
    setStatusMessage(null);
    setSheetOpen(true);
    void runChargeFlow(checkoutBookingId, gatewayMethod, selectedVaBank);
  }

  function handleChangeBank(bank: PaymentVaBank) {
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
      });
      if (!res.ok || !res.data) {
        if (isAlreadyPaidResponse(res.code, res.error)) {
          settledRef.current = true;
          handleAlreadyPaidRedirect();
          return;
        }
        setStatusMessage(res.error || "Unable to check payment status yet.");
        return;
      }
      if (res.data.settled) {
        settledRef.current = true;
        idempotencyRef.current = null;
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
    if (backupSubmitting || confirmed) return;
    setBackupSubmitting(true);
    setStatusMessage(null);
    try {
      let bookingId = checkoutBookingId;
      if (!bookingId) {
        const bookingRes = await ensureBookingForCheckout({
          idempotencyKey: getAttemptIdempotencyKey(),
        });
        if (!bookingRes.ok || !bookingRes.data) {
          setStatusMessage(
            bookingRes.error || "Unable to reserve this time slot."
          );
          return;
        }
        bookingId = bookingRes.data.id;
        setCheckoutBookingId(bookingId);
      }
      setSheetOpen(true);
      const res = await confirmInstantEscrowBackup({
        bookingId,
        stage: "INSPECTION_FEE",
        method: gatewayMethod,
        bank: selectedVaBank,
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
      void instantPayHandlerRef.current();
    }
    window.addEventListener("toolmate:demo-instant-pay", onDemoInstantPay);
    return () => {
      window.removeEventListener("toolmate:demo-instant-pay", onDemoInstantPay);
    };
  }, []);

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
      {/* Top Row */}
      <div className="flex items-center justify-between">
        <Link
          href="/technicians"
          aria-label="Back to technician picker"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
        Booking Summary
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Booking Summary */}
        <div className="space-y-3">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-header)] text-center font-display text-[11.5px] font-bold text-white">
                  {selectedTechInitials}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Technician
                  </div>
                  <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                    {selectedTechName} · {selectedTechSpecialty}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  <Calendar size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Schedule &amp; Area
                  </div>
                  <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                    {selectedSlotLabel} · {userLocation.area}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  <FileText size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Attachment
                  </div>
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    Pre-Visit Job Brief + 1 Photo attached
                  </div>
                </div>
              </div>
            </div>

            <div className="my-3 h-px bg-[var(--bg-muted)]" />

            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[var(--text-secondary)]">Flat Inspection Fee</span>
              <span className="font-semibold text-[var(--text-primary)]">Rp 35,000</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Total
              </span>
              <span className="font-display text-[18px] font-extrabold text-[var(--text-primary)]">
                Rp 35,000
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <EscrowLockBadge size="sm" />
              <p className="text-[12px] leading-snug text-[var(--text-secondary)]">
                Held safely with Payment Protection. Credited to your repair if
                you approve the quote.
              </p>
            </div>
          </section>
        </div>

        {/* Payment Method Selector + Pay CTA */}
        <div className="space-y-3">
          <PaymentMethodSelector locked={Boolean(charge && !confirmed)} />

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
                  Choose Another Slot
                </Link>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenPaymentSheet}
            className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[15px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Pay Rp 35,000
          </button>
        </div>
      </div>

      {/* Stage 1 Midtrans Payment Sheet */}
      <MidtransPaymentSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        stage="INSPECTION_FEE"
        amount={35000}
        technicianName={selectedTechName}
        qrisSeconds={qrisSeconds}
        charge={charge}
        charging={charging}
        chargeError={chargeError}
        selectedBank={selectedVaBank}
        onChangeBank={handleChangeBank}
        onRetryCharge={() =>
          void runChargeFlow(checkoutBookingId, gatewayMethod, selectedVaBank)
        }
        onCheckStatus={handleCheckStatus}
        checkingStatus={checkingStatus}
        statusMessage={statusMessage}
        onInstantBackupPay={handleInstantBackupPay}
        backupSubmitting={backupSubmitting}
        confirmed={confirmed}
        confirmedCtaLabel="View Booking"
        onConfirmedNavigate={() => router.push("/bookings")}
        onSwitchPaymentMethod={() => {
          setCharge(null);
          setChargeError(null);
          setStatusMessage(null);
          setSheetOpen(false);
        }}
        onChangeTechnician={() => {
          setSheetOpen(false);
          router.push("/technicians");
        }}
        onCancelToBookings={() => {
          setSheetOpen(false);
          router.push(checkoutBookingId ? "/bookings" : "/home");
        }}
      />
    </div>
  );
}
