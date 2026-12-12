"use client";

import React, { useState } from "react";
import { Check, ChevronDown, Copy, ShieldCheck } from "lucide-react";
import { formatRupiah } from "@/components/DemoAppProvider";
import type { EscrowStatus, EscrowTransaction } from "@/types/database";

interface EscrowAuditTrailProps {
  transactions?: EscrowTransaction[] | null;
}

const STATUS_STYLE: Record<EscrowStatus, string> = {
  HELD_IN_ESCROW: "border-[#15803D]/30 bg-[var(--success-bg)] text-[var(--success-fg)]",
  PAID_OUT: "border-[var(--success-border)] bg-[var(--success-bg-strong)] text-[var(--success-fg)]",
  DISPUTED: "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]",
  PENDING: "border-[#D97706]/40 bg-[var(--warning-bg)] text-[var(--warning-title)]",
  REFUNDED: "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]",
  EXPIRED: "border-[#D97706]/40 bg-[var(--warning-bg)] text-[var(--warning-title)]",
  FAILED: "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]",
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
  midtrans_recharge_created: "New payment created",
  midtrans_webhook_settled: "Payment confirmed",
  midtrans_status_poll: "Payment confirmed",
  pay_inspection: "Inspection fee held",
  submit_quote: "Itemized quote sent",
  approve_quote: "Repair balance held",
  decline_quote: "Quote declined — handover requested",
  submit_handover_report: "Handover report submitted for review",
  confirm_handover: "Handover approved — Rp 35,000 released",
  confirm_complete: "Payment released",
  submit_review: "Verified review posted",
  report_issue: "Payout paused for review",
  withdraw_dispute: "Issue report withdrawn",
  accept_refund: "Refund approved by technician",
  escalate_cs: "Escalated to ToolMate Support",
  cancel_refund: "Booking cancelled — full refund",
  cancel_unpaid: "Unpaid booking request cancelled",
  expire_sla: "Response window ended — rebook unlocked",
  sla_expired: "Response window ended — rebook unlocked",
  rebook_technician: "Booking transferred to replacement technician",
  rebook: "Booking transferred to replacement technician",
  refund: "Payment refunded",
  admin_release_to_technician: "Dispute resolved — payment released to technician",
  release_to_technician: "Dispute resolved — payment released to technician",
  admin_refund_to_homeowner: "Dispute resolved — refunded to homeowner",
  refund_to_homeowner: "Dispute resolved — refunded to homeowner",
  admin_send_note: "Support mediation note added",
  send_note: "Support mediation note added",
  admin_escalate_cs: "Escalated to ToolMate Support",
  admin_resolve_dispute: "Dispute resolved by ToolMate Support",
  admin_approve_technician: "Technician verified by ToolMate",
  approve_technician: "Technician verified by ToolMate",
  admin_revoke_technician: "Technician verification updated",
  revoke_technician: "Technician verification updated",
};

function formatActorRole(role?: string | null): string {
  switch ((role || "").trim().toLowerCase()) {
    case "homeowner":
      return "Homeowner";
    case "technician":
      return "Technician";
    case "admin":
      return "ToolMate Support";
    case "gateway":
      return "Payment Partner";
    default:
      return "ToolMate";
  }
}

function formatEventLabel(raw: string, txStatus?: string): string {
  const key = raw.trim().toLowerCase();
  if (key === "midtrans_webhook" || key === "midtrans_status_poll") {
    const st = (txStatus || "").trim().toLowerCase();
    if (!st && key === "midtrans_status_poll") return "Payment confirmed";
    if (st === "settlement" || st === "capture") return "Payment confirmed";
    if (st === "expire") return "Payment expired";
    if (st === "cancel" || st === "deny" || st === "failure") {
      return "Payment failed";
    }
    if (st === "refund" || st === "partial_refund") return "Payment refunded";
    if (st === "pending") return "Status checked";
    return "Payment update";
  }
  if (EVENT_LABELS[key]) return EVENT_LABELS[key];
  if (key.startsWith("admin_")) return "ToolMate Support update";
  return "Payment update";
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
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-subtle)]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
            <ShieldCheck size={14} strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
              Payment Timeline
            </div>
            <div className="truncate text-[11px] text-[var(--text-secondary)]">
              {transactions.length} stage{transactions.length > 1 ? "s" : ""} ·{" "}
              {latest.gateway_order_id || "Payment record"}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
              STATUS_STYLE[latest.status] ||
              "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            }`}
          >
            {formatPaymentStatus(latest.status, latest.amount)}
          </span>
          <ChevronDown
            size={15}
            strokeWidth={1.85}
            className={`text-[var(--text-secondary)] transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="space-y-3 border-t border-[var(--border-divider)] px-4 py-3.5">
          {transactions.map((tx) => {
            const rawEvents = Array.isArray(tx.webhook_event_log)
              ? tx.webhook_event_log
              : [];
            const seenConfirmedOrders = new Set<string>();
            const events = rawEvents.filter((ev) => {
              const label = formatEventLabel(ev.event, ev.transaction_status);
              if (label === "Payment confirmed") {
                const key = ev.gateway_order_id || tx.gateway_order_id || tx.id;
                if (seenConfirmedOrders.has(key)) return false;
                seenConfirmedOrders.add(key);
              }
              return true;
            });
            return (
              <div
                key={tx.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                      {tx.stage === "INSPECTION_FEE"
                        ? "Stage 1 · Inspection Fee"
                        : "Stage 2 · Repair Balance"}
                    </div>
                    <div className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                      {formatRupiah(tx.amount)}
                    </div>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
                      STATUS_STYLE[tx.status] ||
                      "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                    }`}
                  >
                    {formatPaymentStatus(tx.status, tx.amount)}
                  </span>
                </div>

                {tx.gateway_order_id && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5">
                    <span className="truncate font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                      {tx.gateway_order_id}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyOrderId(tx.gateway_order_id as string)
                      }
                      aria-label="Copy payment reference ID"
                      className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {copiedId === tx.gateway_order_id ? (
                        <Check size={11} strokeWidth={2.2} className="text-[var(--success-fg)]" />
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
                  <div className="mt-2.5 space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                    <div className="text-[10px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
                      Activity ({events.length})
                    </div>
                    {events.map((ev, idx) => (
                      <div
                        key={`${ev.event}-${ev.timestamp}-${idx}`}
                        className="flex items-start justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {formatEventLabel(ev.event, ev.transaction_status)}
                          </span>
                          <span className="ml-1.5 text-[var(--text-secondary)]">
                            · {formatActorRole(ev.actor_role)}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10.5px] text-[var(--text-secondary)]">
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
