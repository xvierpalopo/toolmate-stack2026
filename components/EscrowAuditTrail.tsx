"use client";

import React, { useState } from "react";
import { Check, ChevronDown, Copy, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatDateTimeLocale, formatRupiahLocale } from "@/lib/demoLocalization";
import { getEscrowFundPosition } from "@/lib/escrowDisplay";
import type { Locale } from "@/lib/i18n";
import type { BookingStatus, EscrowStatus, EscrowTransaction } from "@/types/database";

interface EscrowAuditTrailProps {
  transactions?: EscrowTransaction[] | null;
  bookingStatus?: BookingStatus | null;
  role?: "homeowner" | "technician";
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

function formatPaymentStatus(
  status: EscrowStatus,
  amount: number | undefined,
  locale: Locale
): string {
  const isId = locale === "id";
  switch (status) {
    case "HELD_IN_ESCROW":
      return isId
        ? `${formatRupiahLocale("id", amount ?? 35000)} ditahan`
        : `${formatRupiahLocale("en", amount ?? 35000)} held`;
    case "PAID_OUT":
      return isId ? "Dana dicairkan" : "Payment released";
    case "DISPUTED":
      return isId ? "Dana ditahan · Mediasi" : "Held · Mediation";
    case "PENDING":
      return isId ? "Menunggu pembayaran" : "Waiting for payment";
    case "REFUNDED":
      return isId ? "Dana dikembalikan" : "Refunded";
    case "EXPIRED":
      return isId ? "Kedaluwarsa" : "Expired";
    case "FAILED":
      return isId ? "Pembayaran gagal" : "Payment failed";
    default:
      return isId ? "Pembaruan pembayaran" : "Payment update";
  }
}

const EVENT_LABELS: Record<string, { en: string; id: string }> = {
  midtrans_charge_created: { en: "Payment created", id: "Pembayaran dibuat" },
  midtrans_recharge_created: { en: "New payment created", id: "Pembayaran baru dibuat" },
  midtrans_webhook_settled: { en: "Payment confirmed", id: "Pembayaran dikonfirmasi" },
  midtrans_status_poll: { en: "Payment confirmed", id: "Pembayaran dikonfirmasi" },
  pay_inspection: { en: "Inspection fee held", id: "Biaya pengecekan ditahan" },
  submit_quote: { en: "Itemized quote sent", id: "Penawaran rinci dikirim" },
  approve_quote: { en: "Repair balance held", id: "Sisa biaya perbaikan ditahan" },
  decline_quote: { en: "Quote declined — report requested", id: "Penawaran ditolak — laporan diminta" },
  submit_handover_report: { en: "Diagnostic report submitted for review", id: "Laporan diagnosa dikirim untuk tinjauan" },
  confirm_handover: { en: "Report approved — Rp 35,000 released", id: "Laporan disetujui — Rp 35.000 dicairkan" },
  confirm_complete: { en: "Payment released", id: "Pembayaran dicairkan" },
  submit_review: { en: "Verified review posted", id: "Ulasan terverifikasi dikirim" },
  report_issue: { en: "Payout paused for review", id: "Pencairan ditahan untuk tinjauan" },
  withdraw_dispute: { en: "Issue report withdrawn", id: "Laporan kendala ditarik" },
  accept_refund: { en: "Refund approved by technician", id: "Pengembalian disetujui teknisi" },
  escalate_cs: { en: "Escalated to ToolMate Support", id: "Diteruskan ke Tim Bantuan ToolMate" },
  cancel_refund: { en: "Booking cancelled — full refund", id: "Pesanan dibatalkan — dana kembali penuh" },
  cancel_unpaid: { en: "Unpaid booking request cancelled", id: "Permintaan belum dibayar dibatalkan" },
  expire_sla: { en: "Response window ended — rebook unlocked", id: "Batas waktu habis — pindah teknisi terbuka" },
  sla_expired: { en: "Response window ended — rebook unlocked", id: "Batas waktu habis — pindah teknisi terbuka" },
  rebook_technician: { en: "Booking transferred to replacement technician", id: "Pesanan dialihkan ke teknisi pengganti" },
  rebook: { en: "Booking transferred to replacement technician", id: "Pesanan dialihkan ke teknisi pengganti" },
  refund: { en: "Payment refunded", id: "Pembayaran dikembalikan" },
  admin_release_to_technician: { en: "Dispute resolved — payment released to technician", id: "Kendala selesai — dana dicairkan ke teknisi" },
  release_to_technician: { en: "Dispute resolved — payment released to technician", id: "Kendala selesai — dana dicairkan ke teknisi" },
  admin_refund_to_homeowner: { en: "Dispute resolved — refunded to homeowner", id: "Kendala selesai — dikembalikan ke pemilik rumah" },
  refund_to_homeowner: { en: "Dispute resolved — refunded to homeowner", id: "Kendala selesai — dikembalikan ke pemilik rumah" },
  admin_send_note: { en: "Support mediation note added", id: "Catatan mediasi ditambahkan" },
  send_note: { en: "Support mediation note added", id: "Catatan mediasi ditambahkan" },
  admin_escalate_cs: { en: "Escalated to ToolMate Support", id: "Diteruskan ke Tim Bantuan ToolMate" },
  admin_resolve_dispute: { en: "Dispute resolved by ToolMate Support", id: "Kendala diselesaikan Tim Bantuan ToolMate" },
  admin_approve_technician: { en: "Technician verified by ToolMate", id: "Teknisi diverifikasi ToolMate" },
  approve_technician: { en: "Technician verified by ToolMate", id: "Teknisi diverifikasi ToolMate" },
  admin_revoke_technician: { en: "Technician verification updated", id: "Verifikasi teknisi diperbarui" },
  revoke_technician: { en: "Technician verification updated", id: "Verifikasi teknisi diperbarui" },
};

function formatActorRole(role: string | null | undefined, locale: Locale): string {
  const isId = locale === "id";
  switch ((role || "").trim().toLowerCase()) {
    case "homeowner":
      return isId ? "Pemilik Rumah" : "Homeowner";
    case "technician":
      return isId ? "Teknisi" : "Technician";
    case "admin":
      return isId ? "Tim Bantuan ToolMate" : "ToolMate Support";
    case "gateway":
      return isId ? "Mitra Pembayaran" : "Payment Partner";
    default:
      return "ToolMate";
  }
}

function formatEventLabel(raw: string, txStatus: string | undefined, locale: Locale): string {
  const isId = locale === "id";
  const key = raw.trim().toLowerCase();
  if (key === "midtrans_webhook" || key === "midtrans_status_poll") {
    const st = (txStatus || "").trim().toLowerCase();
    if (!st && key === "midtrans_status_poll") return isId ? "Pembayaran dikonfirmasi" : "Payment confirmed";
    if (st === "settlement" || st === "capture") return isId ? "Pembayaran dikonfirmasi" : "Payment confirmed";
    if (st === "expire") return isId ? "Pembayaran kedaluwarsa" : "Payment expired";
    if (st === "cancel" || st === "deny" || st === "failure") {
      return isId ? "Pembayaran gagal" : "Payment failed";
    }
    if (st === "refund" || st === "partial_refund") return isId ? "Pembayaran dikembalikan" : "Payment refunded";
    if (st === "pending") return isId ? "Status diperiksa" : "Status checked";
    return isId ? "Pembaruan pembayaran" : "Payment update";
  }
  const entry = EVENT_LABELS[key];
  if (entry) return isId ? entry.id : entry.en;
  if (key.startsWith("admin_")) return isId ? "Pembaruan Tim Bantuan ToolMate" : "ToolMate Support update";
  return isId ? "Pembaruan pembayaran" : "Payment update";
}

function formatAuditTime(iso: string, locale: Locale): string {
  return (
    formatDateTimeLocale(locale, iso, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }) || iso
  );
}

export function EscrowAuditTrail({
  transactions,
  bookingStatus,
  role = "homeowner",
}: EscrowAuditTrailProps) {
  const { locale, tr } = useLanguage();
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!transactions || transactions.length === 0) {
    return null;
  }

  const latest = transactions[0];
  const fundPosition = getEscrowFundPosition({
    bookingStatus,
    transactions,
    role,
    locale,
  });
  const showHighlightBanner =
    fundPosition.isMediationPaused || fundPosition.isHoldWindow48h;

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
              {tr("Payment Timeline", "Riwayat Pembayaran")}
            </div>
            <div className="text-[11px] leading-snug break-words text-[var(--text-secondary)]">
              {locale === "id"
                ? `${transactions.length} tahap`
                : `${transactions.length} stage${transactions.length > 1 ? "s" : ""}`}{" "}
              · {latest.gateway_order_id || tr("Payment record", "Catatan pembayaran")}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
              STATUS_STYLE[latest.status] ||
              "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            }`}
          >
            {formatPaymentStatus(latest.status, latest.amount, locale)}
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

      {showHighlightBanner && (
        <div
          data-testid="escrow-audit-position-banner"
          className={`mx-3.5 mb-3 rounded-lg border px-3 py-2 text-[11.5px] font-semibold leading-snug ${
            fundPosition.isMediationPaused
              ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-title)]"
              : "border-[var(--warning-border)] bg-[var(--warning-bg-soft)] text-[var(--warning-title)]"
          }`}
        >
          {fundPosition.headline}
        </div>
      )}

      {open && (
        <div className="space-y-3 border-t border-[var(--border-divider)] px-4 py-3.5">
          {transactions.map((tx) => {
            const rawEvents = Array.isArray(tx.webhook_event_log)
              ? tx.webhook_event_log
              : [];
            const seenConfirmedOrders = new Set<string>();
            const events = rawEvents.filter((ev) => {
              const label = formatEventLabel(ev.event, ev.transaction_status, locale);
              if (label === tr("Payment confirmed", "Pembayaran dikonfirmasi")) {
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
                        ? tr("Stage 1 · Inspection Fee", "Tahap 1 · Biaya Pengecekan")
                        : tr("Stage 2 · Repair Balance", "Tahap 2 · Sisa Biaya Perbaikan")}
                    </div>
                    <div className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                      {formatRupiahLocale(locale, tx.amount)}
                    </div>
                  </div>
                  <span
                    className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
                      STATUS_STYLE[tx.status] ||
                      "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                    }`}
                  >
                    {formatPaymentStatus(tx.status, tx.amount, locale)}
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
                      aria-label={tr("Copy payment reference ID", "Salin ID referensi pembayaran")}
                      className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {copiedId === tx.gateway_order_id ? (
                        <Check size={11} strokeWidth={2.2} className="text-[var(--success-fg)]" />
                      ) : (
                        <Copy size={11} strokeWidth={1.75} />
                      )}
                      <span>
                        {copiedId === tx.gateway_order_id ? tr("Copied", "Disalin") : tr("Copy", "Salin")}
                      </span>
                    </button>
                  </div>
                )}

                {events.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                    <div className="text-[10px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
                      {tr("Activity", "Aktivitas")} ({events.length})
                    </div>
                    {events.map((ev, idx) => (
                      <div
                        key={`${ev.event}-${ev.timestamp}-${idx}`}
                        className="flex items-start justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {formatEventLabel(ev.event, ev.transaction_status, locale)}
                          </span>
                          <span className="ml-1.5 text-[var(--text-secondary)]">
                            · {formatActorRole(ev.actor_role, locale)}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10.5px] text-[var(--text-secondary)]">
                          {formatAuditTime(ev.timestamp, locale)}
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
