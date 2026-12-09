"use client";

import React, { useState } from "react";
import { Check, ChevronDown, Copy, ShieldCheck } from "lucide-react";
import { formatRupiah } from "@/components/DemoAppProvider";
import type { EscrowStatus, EscrowTransaction } from "@/types/database";

interface EscrowAuditTrailProps {
  transactions?: EscrowTransaction[] | null;
}

const STATUS_STYLE: Record<EscrowStatus, string> = {
  HELD_IN_ESCROW: "border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]",
  PAID_OUT: "border-[#15803D] bg-[#DCFCE7] text-[#15803D]",
  DISPUTED: "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]",
  PENDING: "border-[#D97706]/40 bg-[#FEF3C7] text-[#92400E]",
  REFUNDED: "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421]",
  EXPIRED: "border-[#D97706]/40 bg-[#FEF3C7] text-[#92400E]",
  FAILED: "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]",
};

function formatPaymentStatus(status: EscrowStatus, amount?: number): string {
  switch (status) {
    case "HELD_IN_ESCROW":
      return `${formatRupiah(amount ?? 35000)} held safely`;
    case "PAID_OUT":
      return "Payment released";
    case "DISPUTED":
      return "Under review";
    case "PENDING":
      return "Waiting for payment";
    case "REFUNDED":
      return "Refunded";
    case "EXPIRED":
      return "Expired";
    case "FAILED":
      return "Payment failed";
    default:
      return "Payment update";
  }
}

const EVENT_LABELS: Record<string, string> = {
  midtrans_charge_created: "Payment created",
  midtrans_webhook_settled: "Payment confirmed",
  midtrans_status_poll: "Payment confirmed",
  pay_inspection: "Inspection fee held",
  approve_quote: "Repair balance held",
  confirm_complete: "Payment released",
  submit_handover_report: "Inspection fee released",
  report_issue: "Payout paused for review",
  refund: "Payment refunded",
};

function formatEventLabel(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (EVENT_LABELS[key]) return EVENT_LABELS[key];
  const cleaned = raw.replace(/_/g, " ").trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatAuditTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function EscrowAuditTrail({ transactions }: EscrowAuditTrailProps) {
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!transactions || transactions.length === 0) {
    return null;
  }

  const latest = transactions[0];

  function handleCopyOrderId(orderId: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(orderId);
    }
    setCopiedId(orderId);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === orderId ? null : prev));
    }, 1600);
  }

  return (
    <section className="rounded-xl border border-[#E6E1DE] bg-white text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[#FAF8F7]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
            <ShieldCheck size={14} strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[13px] font-extrabold text-[#302421]">
              Payment Timeline
            </div>
            <div className="truncate text-[11px] text-[#6B625E]">
              {transactions.length} stage{transactions.length > 1 ? "s" : ""} ·{" "}
              {latest.gateway_order_id || "Payment record"}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
              STATUS_STYLE[latest.status] ||
              "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421]"
            }`}
          >
            {formatPaymentStatus(latest.status, latest.amount)}
          </span>
          <ChevronDown
            size={15}
            strokeWidth={1.85}
            className={`text-[#6B625E] transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="space-y-3 border-t border-[#EFECE9] px-4 py-3.5">
          {transactions.map((tx) => {
            const events = Array.isArray(tx.webhook_event_log)
              ? tx.webhook_event_log
              : [];
            return (
              <div
                key={tx.id}
                className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#6B625E]">
                      {tx.stage === "INSPECTION_FEE"
                        ? "Stage 1 · Inspection Fee"
                        : "Stage 2 · Repair Balance"}
                    </div>
                    <div className="font-display text-[14px] font-extrabold text-[#302421]">
                      {formatRupiah(tx.amount)}
                    </div>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
                      STATUS_STYLE[tx.status] ||
                      "border-[#E6E1DE] bg-white text-[#302421]"
                    }`}
                  >
                    {formatPaymentStatus(tx.status, tx.amount)}
                  </span>
                </div>

                {tx.gateway_order_id && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-1.5">
                    <span className="truncate font-mono text-[11px] font-semibold text-[#302421]">
                      {tx.gateway_order_id}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyOrderId(tx.gateway_order_id as string)
                      }
                      aria-label="Copy gateway order ID"
                      className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-[#6B625E] hover:text-[#302421]"
                    >
                      {copiedId === tx.gateway_order_id ? (
                        <Check size={11} strokeWidth={2.2} className="text-[#15803D]" />
                      ) : (
                        <Copy size={11} strokeWidth={1.75} />
                      )}
                      <span>
                        {copiedId === tx.gateway_order_id ? "Copied" : "Copy"}
                      </span>
                    </button>
                  </div>
                )}

                {events.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-[#E6E1DE] pt-2">
                    <div className="text-[10px] font-extrabold tracking-wider text-[#9A908C] uppercase">
                      Activity ({events.length})
                    </div>
                    {events.map((ev, idx) => (
                      <div
                        key={`${ev.event}-${ev.timestamp}-${idx}`}
                        className="flex items-start justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#302421]">
                            {formatEventLabel(ev.event)}
                          </span>
                          <span className="ml-1.5 text-[#6B625E]">
                            · {ev.actor_role}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10.5px] text-[#6B625E]">
                          {formatAuditTime(ev.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
