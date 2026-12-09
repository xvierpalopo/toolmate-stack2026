"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { TriageLoadingCard } from "@/components/TriageLoadingCard";
import {
  CredConfirmationView,
  SwipeToConfirm,
} from "@/components/SwipeToConfirm";
import { formatCountdown, formatRupiah } from "@/components/DemoAppProvider";
import { getMidtransSimulatorCopyPayload } from "@/lib/midtransCopy";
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
  stage: EscrowStage;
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
}: MidtransPaymentSheetProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [failedQrOrderId, setFailedQrOrderId] = useState<string | null>(null);

  const payment = charge?.payment ?? null;
  const isSandbox = charge?.mode === "midtrans_sandbox";
  const isQris = payment?.method === "QRIS";
  const activeBank = payment?.bank ?? selectedBank;
  const isMandiri =
    !isQris && (activeBank === "MANDIRI" || Boolean(payment?.billerCode));
  const resolvedAmount = payment?.amount ?? amount;
  const busy = charging || checkingStatus || backupSubmitting;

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

  const sheetTitle = confirmed
    ? "Payment Confirmed"
    : !payment
      ? "Preparing Payment"
      : isQris
        ? "Scan QRIS"
        : isMandiri
          ? "Mandiri Bill Payment"
          : `${activeBank} Virtual Account`;

  const statusBadge = confirmed ? "Payment Protected" : "Protected Payment";

  const methodDisplay = isQris
    ? "QRIS Instant"
    : isMandiri
      ? "Mandiri Bill Payment"
      : `${activeBank} Virtual Account`;

  const qrSrc =
    payment?.qrUrl && failedQrOrderId !== payment.orderId
      ? payment.qrUrl
      : "/demo/qris-dynamic.svg";

  return (
    <FloatingBottomSheet
      open={open}
      onClose={onClose}
      disableClose={backupSubmitting || checkingStatus}
      title={sheetTitle}
      statusBadge={statusBadge}
      ariaLabel={sheetTitle}
      footer={
        confirmed ? (
          <button
            type="button"
            onClick={onConfirmedNavigate}
            className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white"
          >
            {confirmedCtaLabel}
          </button>
        ) : !charge ? null : isSandbox ? (
          <div className="space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onCheckStatus()}
              className="tm-tactile flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#E63E32] px-4 text-center font-display text-[13.5px] font-bold text-white disabled:opacity-60"
            >
              <RefreshCw
                size={14}
                strokeWidth={2}
                className={checkingStatus ? "animate-spin" : ""}
              />
              <span>
                {checkingStatus ? "Checking Status..." : "Check Payment Status"}
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onInstantBackupPay()}
              className="flex h-9 w-full items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-3 text-center text-[11.5px] font-semibold text-[#6B625E] transition-colors hover:bg-[#FAF8F7] hover:text-[#302421] disabled:opacity-50"
            >
              {backupSubmitting
                ? "Confirming Payment..."
                : "Simulate Instant Pay"}
            </button>
          </div>
        ) : (
          <SwipeToConfirm
            label={`Swipe to Pay ${formatRupiah(resolvedAmount)}`}
            submittingLabel="Confirming protected payment..."
            fallbackButtonLabel="Or tap to confirm payment"
            disabled={busy}
            submitting={backupSubmitting}
            onConfirm={onInstantBackupPay}
          />
        )
      }
    >
      {confirmed ? (
        <CredConfirmationView
          title="Payment Confirmed"
          amountLabel={formatRupiah(resolvedAmount)}
          subtitle={
            stage === "INSPECTION_FEE"
              ? "Held safely until inspection and repair are confirmed."
              : "Repair balance held safely until you confirm completion."
          }
          receiptMeta={[
            ...(payment?.orderId
              ? [{ label: "Order ID", value: payment.orderId }]
              : []),
            { label: "Method", value: methodDisplay },
            { label: "Technician", value: technicianName },
            { label: "Protection", value: "2-Stage Payment Protection" },
          ]}
        />
      ) : charging && !charge ? (
        <div className="py-6">
          <TriageLoadingCard
            variant="compact"
            title="Preparing secure payment..."
          />
        </div>
      ) : chargeError && !charge ? (
        <div className="space-y-3 py-2 text-left">
          <div className="flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-[12.5px] font-semibold text-[#991B1B]">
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
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#302421] px-4 font-display text-[13.5px] font-bold text-white"
          >
            <RefreshCw size={14} strokeWidth={2} />
            <span>Try Again</span>
          </button>
        </div>
      ) : payment ? (
        <div className="space-y-3">
          {isQris ? (
            <div className="space-y-3">
              <div className="flex flex-col items-center text-center">
                <span className="text-[12px] font-semibold text-[#6B625E]">
                  Scan with GoPay, OVO, Dana, or m-Banking
                </span>

                <div className="tm-plasma-hero mt-2.5 flex h-[168px] w-[168px] items-center justify-center rounded-xl border border-[#E6E1DE] bg-white p-2">
                  <img
                    key={payment.orderId}
                    src={qrSrc}
                    alt="Dynamic QRIS code"
                    width={150}
                    height={150}
                    onError={() => setFailedQrOrderId(payment.orderId)}
                    className="h-[150px] w-[150px] object-contain"
                  />
                </div>

                <div className="mt-2.5 font-display text-[22px] font-extrabold text-[#302421]">
                  {formatRupiah(resolvedAmount)}
                </div>

                <div className="mt-1 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#FEECEB] px-3 text-center text-[11.5px] font-bold text-[#E63E32]">
                  <Clock size={12} strokeWidth={1.65} className="shrink-0" />
                  <span>Expires in {formatCountdown(qrisSeconds)}</span>
                </div>
              </div>

              {qrisCopyField && (
                <div className="space-y-1.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-[#6B625E]">
                        {qrisCopyField.label}
                      </div>
                      <div className="truncate font-mono text-[11.5px] font-semibold text-[#302421]">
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
                      className="tm-tactile inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#302421] bg-white px-3 text-[11.5px] font-bold text-[#302421] hover:bg-[#FAF8F7]"
                    >
                      {copiedKey === qrisCopyField.key ? (
                        <Check
                          size={12}
                          strokeWidth={2.2}
                          className="text-[#15803D]"
                        />
                      ) : (
                        <Copy size={12} strokeWidth={1.75} />
                      )}
                      <span>
                        {copiedKey === qrisCopyField.key
                          ? "Copied"
                          : qrisCopyField.buttonLabel}
                      </span>
                    </button>
                  </div>
                  <p className="text-[11px] leading-snug text-[#6B625E]">
                    Paste this QRIS URL into Midtrans Simulator, then tap Check
                    Payment Status.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 text-left">
              <div className="text-[12px] font-semibold text-[#6B625E]">
                Select Virtual Account bank
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {VA_BANKS.map((bank) => {
                  const active = bank.id === activeBank;
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      disabled={busy}
                      onClick={() => onChangeBank(bank.id)}
                      className={`h-9 rounded-[10px] border text-center text-[12px] font-bold transition-all active:scale-95 disabled:opacity-60 ${
                        active
                          ? "border-[1.5px] border-[#E63E32] bg-[#FEECEB] text-[#E63E32]"
                          : "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:bg-[#FAF8F7]"
                      }`}
                    >
                      {bank.label}
                    </button>
                  );
                })}
              </div>

              {isMandiri ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-[#6B625E]">
                        Mandiri Biller Code
                      </div>
                      <div className="truncate font-display text-[15px] font-extrabold tracking-wide text-[#302421]">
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
                      className="tm-tactile inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#E6E1DE] bg-white px-2.5 text-[11px] font-bold text-[#302421] hover:bg-[#FAF8F7]"
                    >
                      {copiedKey === "billerCode" ? (
                        <Check
                          size={12}
                          strokeWidth={2.2}
                          className="text-[#15803D]"
                        />
                      ) : (
                        <Copy size={12} strokeWidth={1.75} />
                      )}
                      <span>
                        {copiedKey === "billerCode" ? "Copied" : "Copy"}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-[#6B625E]">
                        Mandiri Bill Key
                      </div>
                      <div className="truncate font-display text-[15px] font-extrabold tracking-wide text-[#302421]">
                        {payment.billKey || "-"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyValue("billKey", payment.billKey || "", true)
                      }
                      className="tm-tactile inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#E6E1DE] bg-white px-2.5 text-[11px] font-bold text-[#302421] hover:bg-[#FAF8F7]"
                    >
                      {copiedKey === "billKey" ? (
                        <Check
                          size={12}
                          strokeWidth={2.2}
                          className="text-[#15803D]"
                        />
                      ) : (
                        <Copy size={12} strokeWidth={1.75} />
                      )}
                      <span>{copiedKey === "billKey" ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 py-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#6B625E]">
                      {activeBank} Virtual Account
                    </div>
                    <div className="truncate font-display text-[15px] font-extrabold tracking-wide text-[#302421]">
                      {payment.vaNumber || "-"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyValue("vaNumber", payment.vaNumber || "", true)
                    }
                    className="tm-tactile inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[11.5px] font-bold text-[#302421] hover:bg-[#FAF8F7]"
                  >
                    {copiedKey === "vaNumber" ? (
                      <Check
                        size={12}
                        strokeWidth={2.2}
                        className="text-[#15803D]"
                      />
                    ) : (
                      <Copy size={12} strokeWidth={1.75} />
                    )}
                    <span>
                      {copiedKey === "vaNumber" ? "Copied" : "Copy VA"}
                    </span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#EFECE9] pt-2.5 text-[13px]">
                <span className="text-[#6B625E]">Amount Due</span>
                <span className="font-display text-[19px] font-extrabold text-[#302421]">
                  {formatRupiah(resolvedAmount)}
                </span>
              </div>
            </div>
          )}

          {/* Simulator Helper Panel (clean, no dev/debug badges) */}
          {isSandbox && (
            <div className="space-y-2 rounded-xl border border-[#E6E1DE] bg-[#FAF8F7] p-3 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[#302421]">
                  Test Payment Simulator
                </span>
                <a
                  href={payment.simulatorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#302421] bg-white px-2.5 text-[11.5px] font-bold text-[#302421] transition-colors hover:bg-[#F6F6F6]"
                >
                  <span>Open Midtrans Simulator</span>
                  <ExternalLink size={12} strokeWidth={1.85} />
                </a>
              </div>
              <p className="text-[11px] leading-snug text-[#6B625E]">
                Finish the payment in Midtrans Simulator, then tap Check Payment
                Status below.
              </p>
              {statusMessage && (
                <div className="rounded-lg border border-[#D97706]/40 bg-[#FEF3C7] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#78350F]">
                  {statusMessage}
                </div>
              )}
            </div>
          )}

          {/* Secondary Reference: Order ID */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EFECE9] bg-white px-3 py-2 text-left">
            <div className="min-w-0">
              <span className="text-[10.5px] font-medium text-[#6B625E]">
                Order ID:{" "}
              </span>
              <span className="truncate font-mono text-[11px] font-semibold text-[#6B625E]">
                {payment.orderId}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyValue("orderId", payment.orderId, true)}
              aria-label="Copy Order ID"
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-semibold text-[#6B625E] hover:bg-[#F6F6F6] hover:text-[#302421]"
            >
              {copiedKey === "orderId" ? (
                <Check size={11} strokeWidth={2.2} className="text-[#15803D]" />
              ) : (
                <Copy size={11} strokeWidth={1.75} />
              )}
              <span>{copiedKey === "orderId" ? "Copied" : "Copy"}</span>
            </button>
          </div>

          {!isSandbox && (
            <p className="text-center text-[11.5px] text-[#6B625E]">
              Your payment stays held safely until you confirm completion.
            </p>
          )}
        </div>
      ) : null}
    </FloatingBottomSheet>
  );
}
