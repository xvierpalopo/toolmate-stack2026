"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  Clock,
  Copy,
  FileText,
  RefreshCw,
} from "lucide-react";
import { formatCountdown, useDemoApp } from "@/components/DemoAppProvider";
import { PaymentMethodSelector } from "@/components/PaymentMethodSelector";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import {
  CredConfirmationView,
  SwipeToConfirm,
} from "@/components/SwipeToConfirm";

const VA_BANKS = [
  { id: "BCA", code: "88010 8123 4567 890" },
  { id: "Mandiri", code: "89508 8123 4567 890" },
  { id: "BNI", code: "88100 8123 4567 890" },
  { id: "BRI", code: "88810 8123 4567 890" },
];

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
    qrisSeconds,
    resetQrisTimer,
    createBookingAndPayInspection,
  } = useDemoApp();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [vaBank, setVaBank] = useState("BCA");
  const [copied, setCopied] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    isSlotConflict: boolean;
  } | null>(null);

  const navTimeoutRef = useRef<number | null>(null);
  const idempotencyRef = useRef<{
    signature: string;
    key: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (navTimeoutRef.current !== null) {
        window.clearTimeout(navTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!sheetOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        setSheetOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sheetOpen, submitting]);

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

  const isQris = paymentMethod === "qris";
  const isExpired = isQris && qrisSeconds <= 0;
  const activeVa = VA_BANKS.find((b) => b.id === vaBank) || VA_BANKS[0];

  function handleOpenPaymentSheet() {
    setErrorBanner(null);
    setConfirmed(false);
    resetQrisTimer();
    setSheetOpen(true);
  }

  async function handleConfirmPayment() {
    if (submitting || isExpired || confirmed) return;
    setSubmitting(true);
    setErrorBanner(null);

    try {
      const res = await createBookingAndPayInspection({
        idempotencyKey: getAttemptIdempotencyKey(),
      });
      if (!res.ok) {
        const isConflict =
          res.code === "SLOT_ALREADY_BOOKED" ||
          res.code === "SLOT_LOCKED" ||
          res.code === "SLOT_UNAVAILABLE";
        if (isConflict) {
          idempotencyRef.current = null;
        }
        setSheetOpen(false);
        setErrorBanner({
          message:
            res.error || "Unable to complete payment for this time slot.",
          isSlotConflict: isConflict,
        });
        return;
      }

      idempotencyRef.current = null;
      setConfirmed(true);
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      navTimeoutRef.current = window.setTimeout(() => {
        router.push("/bookings");
      }, reduced ? 900 : 2400);
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyVa() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(activeVa.code.replace(/\s+/g, ""));
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
      {/* Top Row */}
      <div className="flex items-center justify-between">
        <Link
          href="/technicians"
          aria-label="Back to technician picker"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[#302421]">
        Booking Summary
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Booking Summary */}
        <div className="space-y-3">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#302421] text-center font-display text-[11.5px] font-bold text-white">
                  {selectedTechInitials}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#6B625E]">
                    Technician
                  </div>
                  <div className="text-[13.5px] font-bold text-[#302421]">
                    {selectedTechName} · {selectedTechSpecialty}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                  <Calendar size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#6B625E]">
                    Schedule &amp; Area
                  </div>
                  <div className="text-[13.5px] font-bold text-[#302421]">
                    {selectedSlotLabel} · {userLocation.area}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                  <FileText size={15} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#6B625E]">
                    Attachment
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Pre-Visit Job Brief + 1 Photo attached
                  </div>
                </div>
              </div>
            </div>

            <div className="my-3 h-px bg-[#EFECE9]" />

            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#6B625E]">Flat Inspection Fee</span>
              <span className="font-semibold text-[#302421]">Rp 35,000</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-display text-[15px] font-bold text-[#302421]">
                Total
              </span>
              <span className="font-display text-[18px] font-extrabold text-[#302421]">
                Rp 35,000
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-2.5">
              <EscrowLockBadge size="sm" />
              <p className="text-[12px] leading-snug text-[#6B625E]">
                Held safely in 2-stage escrow. Credited to your repair if you
                approve the quote.
              </p>
            </div>
          </section>
        </div>

        {/* Payment Method Selector + Pay CTA */}
        <div className="space-y-3">
          <PaymentMethodSelector />

          {errorBanner && (
            <div className="space-y-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3.5 text-left text-[12.5px] text-[#991B1B]">
              <div className="flex items-start gap-2 font-semibold">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[#B91C1C]"
                />
                <span>{errorBanner.message}</span>
              </div>
              {errorBanner.isSlotConflict && (
                <Link
                  href="/technicians"
                  className="inline-flex h-9 items-center justify-center rounded-[10px] border border-[#B91C1C] bg-white px-3 text-[12px] font-bold text-[#B91C1C]"
                >
                  Choose Another Slot
                </Link>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenPaymentSheet}
            className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[15px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Pay Rp 35,000
          </button>
        </div>
      </div>

      {/* Step 2 Payment Bottom Sheet (Plasma Duo + CRED Swipe to Confirm) */}
      <FloatingBottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        disableClose={submitting}
        title={
          confirmed
            ? "Payment Confirmed"
            : isQris
              ? "Scan QRIS"
              : "Virtual Account"
        }
        statusBadge={confirmed ? "Escrow Active" : "2-Stage Escrow"}
        ariaLabel={
          confirmed
            ? "Payment Confirmed"
            : isQris
              ? "Scan QRIS"
              : "Virtual Account"
        }
        footer={
          confirmed ? (
            <button
              type="button"
              onClick={() => router.push("/bookings")}
              className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white"
            >
              View Order Tracking
            </button>
          ) : (
            <SwipeToConfirm
              label="Swipe to Pay Rp 35,000"
              submittingLabel="Confirming escrow payment..."
              fallbackButtonLabel="Or tap to confirm payment"
              disabled={submitting || isExpired}
              submitting={submitting}
              onConfirm={handleConfirmPayment}
            />
          )
        }
      >
        {confirmed ? (
          <CredConfirmationView
            title="Payment Confirmed"
            amountLabel="Rp 35,000"
            subtitle="Held safely until inspection & repair are confirmed."
            receiptMeta={[
              {
                label: "Method",
                value: isQris ? "QRIS Instant" : `${activeVa.id} Virtual Account`,
              },
              { label: "Technician", value: selectedTechName },
              { label: "Protection", value: "2-Stage Escrow Active" },
            ]}
          />
        ) : isQris ? (
          <div className="flex flex-col items-center text-center">
            <span className="text-[12px] font-semibold text-[#6B625E]">
              Scan with GoPay, OVO, Dana, or m-Banking
            </span>

            <div className="tm-plasma-hero mt-3 flex h-[156px] w-[156px] items-center justify-center rounded-xl border border-[#E6E1DE] bg-white p-2">
              <img
                src="/demo/qris-dynamic.svg"
                alt="ToolMate Dynamic QRIS code"
                width={140}
                height={140}
                className={`h-[140px] w-[140px] ${isExpired ? "opacity-30" : ""}`}
              />
            </div>

            <div className="mt-3 font-display text-[22px] font-extrabold text-[#302421]">
              Rp 35,000
            </div>

            {isExpired ? (
              <button
                type="button"
                onClick={resetQrisTimer}
                className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#D97706] bg-[#FEF3C7] px-3 text-[12px] font-bold text-[#B45309]"
              >
                <RefreshCw
                  size={12}
                  strokeWidth={1.65}
                  className="shrink-0"
                />
                <span>QR Expired — Generate New QR</span>
              </button>
            ) : (
              <div className="mt-1.5 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#FEECEB] px-3 text-center text-[12px] font-bold text-[#E63E32]">
                <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                <span>Expires in {formatCountdown(qrisSeconds)}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-left">
            <div className="text-[12px] font-semibold text-[#6B625E]">
              Select a bank for sandbox transfer
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {VA_BANKS.map((bank) => {
                const active = bank.id === vaBank;
                return (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => setVaBank(bank.id)}
                    className={`h-9 rounded-[10px] border text-center text-[12px] font-bold transition-all active:scale-95 ${
                      active
                        ? "border-[1.5px] border-[#E63E32] bg-[#FEECEB] text-[#E63E32]"
                        : "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:bg-[#FAF8F7]"
                    }`}
                  >
                    {bank.id}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#6B625E]">
                  {activeVa.id} Virtual Account
                </div>
                <div className="truncate font-display text-[15px] font-extrabold tracking-wide text-[#302421]">
                  {activeVa.code}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyVa}
                className="tm-tactile inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[11.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
              >
                <Copy size={12} strokeWidth={1.65} className="shrink-0" />
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#EFECE9] pt-3 text-[13px]">
              <span className="text-[#6B625E]">Amount Due</span>
              <span className="font-display text-[20px] font-extrabold text-[#302421]">
                Rp 35,000
              </span>
            </div>
          </div>
        )}
      </FloatingBottomSheet>
    </div>
  );
}
