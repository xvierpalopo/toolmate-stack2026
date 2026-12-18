"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import {
  useDemoApp,
  type EnrichedBooking,
} from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  formatDateTimeLocale,
  formatRupiahLocale,
  localizeComplaint,
} from "@/lib/demoLocalization";
import { getBookingStatusMeta } from "@/lib/bookingRoutes";
import {
  formatEscrowOrderCode,
  formatEscrowPaymentMethod,
  formatSingleTxEscrowLabel,
  getEscrowFundPosition,
  type EscrowPositionTone,
} from "@/lib/escrowDisplay";

function toneBadgeClasses(tone: EscrowPositionTone): string {
  switch (tone) {
    case "mediation":
      return "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]";
    case "hold48h":
      return "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-title)]";
    case "held":
      return "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]";
    case "released":
      return "border-[var(--success-border)] bg-[var(--success-bg-strong)] text-[var(--success-fg)]";
    case "refunded":
    case "neutral":
      return "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]";
    case "pending":
    default:
      return "border-[var(--warning-border)] bg-[var(--warning-bg-soft)] text-[var(--warning-fg)]";
  }
}

function toneCalloutClasses(tone: EscrowPositionTone): string {
  switch (tone) {
    case "mediation":
      return "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-title)]";
    case "hold48h":
      return "border-[var(--warning-border)] bg-[var(--warning-bg-soft)] text-[var(--warning-title)]";
    case "held":
    case "released":
      return "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]";
    case "refunded":
    case "neutral":
    case "pending":
    default:
      return "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]";
  }
}

interface BookingReceiptSheetProps {
  open: boolean;
  onClose: () => void;
  booking: EnrichedBooking | null;
  role: "homeowner" | "technician";
  homeownerDisplayName?: string;
}

export function BookingReceiptSheet({
  open,
  onClose,
  booking,
  role,
  homeownerDisplayName,
}: BookingReceiptSheetProps) {
  const { locale, tr } = useLanguage();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!booking) return null;

  const orderCode = formatEscrowOrderCode(booking.id);
  const statusMeta = getBookingStatusMeta(booking.status, locale);
  const fundPos = getEscrowFundPosition({
    bookingStatus: booking.status,
    transactions: booking.escrow_transactions,
    totalQuote: booking.total_quote,
    role,
    locale,
  });

  const txs = booking.escrow_transactions ?? [];
  const stage1Tx = txs.find((tx) => tx.stage === "INSPECTION_FEE") ?? null;
  const stage2Tx =
    txs.find((tx) => tx.stage === "REPAIR_BALANCE") ?? null;

  const quoteItems = Array.isArray(booking.quote_items)
    ? booking.quote_items
    : [];
  const quoteSubtotal =
    typeof booking.total_quote === "number" && booking.total_quote > 0
      ? booking.total_quote
      : quoteItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const techName =
    booking.technician?.full_name || tr("Verified Pro", "Teknisi Terverifikasi");
  const ownerName =
    homeownerDisplayName || tr("Homeowner", "Pemilik Rumah");
  const issueTitle =
    booking.service_request?.ai_triage_json?.issue_summary ||
    booking.service_request?.description ||
    tr("Home Repair Visit", "Kunjungan Perbaikan Rumah");

  const createdLabel =
    formatDateTimeLocale(locale, booking.created_at, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }) || "";

  function handleCopyRef(ref: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(ref);
    }
    setCopiedId(ref);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === ref ? null : prev));
    }, 1600);
  }

  return (
    <FloatingBottomSheet
      nativeI18n
      open={open}
      onClose={onClose}
      title={
        role === "technician"
          ? tr("Earnings & Transaction Summary", "Rincian Pendapatan & Transaksi")
          : tr("Payment Receipt & Breakdown", "Bukti & Rincian Transaksi")
      }
      subtitle={`#${orderCode}${createdLabel ? ` · ${createdLabel}` : ""}`}
      statusBadge={statusMeta.shortLabel}
      ariaLabel={tr("Transaction receipt details", "Rincian bukti transaksi")}
    >
      <div
        data-testid="booking-receipt-sheet-content"
        className="space-y-3.5 text-left"
      >
        {/* Prominent Escrow Fund Position Callout */}
        <div
          data-testid="receipt-escrow-position"
          className={`rounded-xl border p-3.5 ${toneCalloutClasses(fundPos.tone)}`}
        >
          <div className="flex items-start gap-2.5">
            {fundPos.isMediationPaused ? (
              <AlertTriangle size={17} strokeWidth={2} className="mt-0.5 shrink-0" />
            ) : fundPos.isHoldWindow48h ? (
              <Clock size={17} strokeWidth={2} className="mt-0.5 shrink-0" />
            ) : fundPos.isReleased ? (
              <CheckCircle2 size={17} strokeWidth={2} className="mt-0.5 shrink-0" />
            ) : (
              <ShieldCheck size={17} strokeWidth={2} className="mt-0.5 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-extrabold leading-snug">
                {fundPos.headline}
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                {fundPos.detail}
              </p>
            </div>
          </div>
        </div>

        {/* Order Metadata */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-secondary)]">
              {tr("Order Code", "Kode Pesanan")}
            </span>
            <span className="font-mono font-bold text-[var(--text-primary)]">
              #{orderCode}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="text-[var(--text-secondary)]">
              {role === "technician"
                ? tr("Homeowner", "Pemilik Rumah")
                : tr("Technician", "Teknisi")}
            </span>
            <span className="font-semibold text-[var(--text-primary)]">
              {role === "technician" ? ownerName : techName}
            </span>
          </div>
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <span className="shrink-0 text-[var(--text-secondary)]">
              {tr("Service", "Layanan")}
            </span>
            <span className="text-right font-semibold text-[var(--text-primary)]">
              {localizeComplaint(locale, issueTitle)}
            </span>
          </div>
        </div>

        {/* Stage 1 Breakdown */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-extrabold text-[var(--text-secondary)]">
              {tr("Stage 1 · Inspection Deposit", "Tahap 1 · Biaya Pengecekan")}
            </span>
            {stage1Tx && (
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${toneBadgeClasses(
                  fundPos.isMediationPaused
                    ? "mediation"
                    : fundPos.isHoldWindow48h
                      ? "hold48h"
                      : stage1Tx.status === "PAID_OUT"
                        ? "released"
                        : stage1Tx.status === "REFUNDED"
                          ? "refunded"
                          : stage1Tx.status === "HELD_IN_ESCROW"
                            ? "held"
                            : "pending"
                )}`}
              >
                {formatSingleTxEscrowLabel(
                  stage1Tx.status,
                  booking.status,
                  locale
                )}
              </span>
            )}
          </div>

          <div className="mt-2 space-y-1 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-primary)]">
                {fundPos.consultCreditApplied
                  ? tr(
                      "Inspection fee (after Rp 15,000 consult credit)",
                      "Biaya pengecekan (dipotong kredit konsultasi Rp 15.000)"
                    )
                  : tr("Inspection fee", "Biaya pengecekan")}
              </span>
              <span className="font-display font-extrabold text-[var(--text-primary)]">
                {formatRupiahLocale(
                  locale,
                  stage1Tx ? fundPos.stage1Amount : 35000
                )}
              </span>
            </div>
            {fundPos.consultCreditApplied && (
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[var(--success-fg)]">
                <span>
                  {tr(
                    "Online consultation credit applied",
                    "Kredit konsultasi online terpakai"
                  )}
                </span>
                <span>-{formatRupiahLocale(locale, 15000)}</span>
              </div>
            )}
            {stage1Tx && (
              <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)]">
                <span>{tr("Payment method", "Metode pembayaran")}</span>
                <span>
                  {formatEscrowPaymentMethod(stage1Tx.payment_method, locale)}
                </span>
              </div>
            )}
          </div>

          {stage1Tx?.gateway_order_id && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
              <span className="truncate font-mono text-[10.5px] font-semibold text-[var(--text-secondary)]">
                {stage1Tx.gateway_order_id}
              </span>
              <button
                type="button"
                onClick={() => handleCopyRef(stage1Tx.gateway_order_id as string)}
                className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {copiedId === stage1Tx.gateway_order_id ? (
                  <Check size={11} className="text-[var(--success-fg)]" />
                ) : (
                  <Copy size={11} />
                )}
                <span>
                  {copiedId === stage1Tx.gateway_order_id
                    ? tr("Copied", "Disalin")
                    : tr("Copy", "Salin")}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Stage 2 Breakdown (Parts + Labor) */}
        {(quoteItems.length > 0 || stage2Tx || quoteSubtotal > 0) && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-extrabold text-[var(--text-secondary)]">
                {tr(
                  "Stage 2 · Parts & Repair Labor",
                  "Tahap 2 · Suku Cadang & Jasa"
                )}
              </span>
              {stage2Tx && (
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${toneBadgeClasses(
                    fundPos.isMediationPaused
                      ? "mediation"
                      : fundPos.isHoldWindow48h
                        ? "hold48h"
                        : stage2Tx.status === "PAID_OUT"
                          ? "released"
                          : stage2Tx.status === "REFUNDED"
                            ? "refunded"
                            : stage2Tx.status === "HELD_IN_ESCROW"
                              ? "held"
                              : "pending"
                  )}`}
                >
                  {formatSingleTxEscrowLabel(
                    stage2Tx.status,
                    booking.status,
                    locale
                  )}
                </span>
              )}
            </div>

            {quoteItems.length > 0 && (
              <div className="mt-2 space-y-1.5 text-[12px]">
                {quoteItems.map((item, idx) => (
                  <div
                    key={item.id || `inv-item-${idx}`}
                    className="flex items-start justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-start gap-1.5">
                      <span className="mt-0.5 shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--text-secondary)]">
                        {item.section === "labor"
                          ? tr("Labor", "Jasa")
                          : tr("Parts", "Suku Cadang")}
                      </span>
                      <span className="break-words text-[var(--text-primary)]">
                        {localizeComplaint(locale, item.label)}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold text-[var(--text-primary)]">
                      {formatRupiahLocale(locale, Number(item.amount || 0))}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="my-2 h-px bg-[var(--border-divider)]" />

            <div className="space-y-1 text-[12px]">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>{tr("Repair subtotal", "Subtotal perbaikan")}</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatRupiahLocale(locale, quoteSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between font-semibold text-[var(--success-fg)]">
                <span>
                  {tr("Inspection credit deducted", "Potongan biaya pengecekan")}
                </span>
                <span>-{formatRupiahLocale(locale, 35000)}</span>
              </div>
              <div className="flex items-center justify-between font-bold text-[var(--text-primary)]">
                <span>
                  {tr("Stage 2 repair balance", "Sisa biaya perbaikan (Tahap 2)")}
                </span>
                <span className="font-display">
                  {formatRupiahLocale(
                    locale,
                    stage2Tx
                      ? fundPos.stage2Amount
                      : Math.max(0, quoteSubtotal - 35000)
                  )}
                </span>
              </div>
              {stage2Tx && (
                <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                  <span>{tr("Payment method", "Metode pembayaran")}</span>
                  <span>
                    {formatEscrowPaymentMethod(stage2Tx.payment_method, locale)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Grand Total Summary */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-header)] px-4 py-3 text-white">
          <div className="min-w-0">
            <div className="text-[11.5px] font-semibold text-white/80">
              {role === "technician"
                ? tr("Total Recorded Order Value", "Total Nilai Transaksi Pesanan")
                : tr("Total Paid & Protected", "Total Pembayaran Terlindungi")}
            </div>
            <div className="text-[11px] text-white/70">{fundPos.badge}</div>
          </div>
          <div className="shrink-0 font-display text-[18px] font-extrabold">
            {formatRupiahLocale(locale, fundPos.totalProtected)}
          </div>
        </div>
      </div>
    </FloatingBottomSheet>
  );
}

interface OrderHistoryAndReceiptSectionProps {
  role: "homeowner" | "technician";
  activeBookingId?: string | null;
  compact?: boolean;
  className?: string;
}

export function OrderHistoryAndReceiptSection({
  role,
  activeBookingId,
  compact = false,
  className = "",
}: OrderHistoryAndReceiptSectionProps) {
  const { locale, tr } = useLanguage();
  const { liveBookings, liveBookingsRole, homeownerProfile } = useDemoApp();
  const [selectedBooking, setSelectedBooking] =
    useState<EnrichedBooking | null>(null);

  const visibleBookings =
    liveBookingsRole === role ? liveBookings : [];

  const sortedBookings = [...visibleBookings].sort(
    (a, b) =>
      Date.parse(b.updated_at || b.created_at || "") -
      Date.parse(a.updated_at || a.created_at || "")
  );

  const displayList = compact ? sortedBookings.slice(0, 3) : sortedBookings;

  return (
    <section
      data-testid={`${role}-transaction-history`}
      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
            <Receipt size={14} strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
              {role === "technician"
                ? tr("Job & Earnings History", "Riwayat Pekerjaan & Pendapatan")
                : tr("Order & Transaction History", "Riwayat Pesanan & Transaksi")}
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {role === "technician"
                ? tr(
                    "Per-order breakdown and escrow payout status",
                    "Rincian pendapatan & posisi dana escrow tiap pesanan"
                  )
                : tr(
                    "Check past orders, receipts, and escrow status",
                    "Cek pesanan sebelumnya, bukti pembayaran, dan posisi dana"
                  )}
            </p>
          </div>
        </div>
        {sortedBookings.length > 0 && (
          <span className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--text-secondary)]">
            {sortedBookings.length}
          </span>
        )}
      </div>

      {displayList.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-[12px] text-[var(--text-secondary)]">
          {role === "technician"
            ? tr(
                "No recorded job transactions yet. Accepted and completed orders will appear here with per-order earnings.",
                "Belum ada riwayat transaksi pekerjaan. Pesanan yang Anda terima dan selesaikan akan tercatat di sini beserta rincian pendapatannya."
              )
            : tr(
                "No transaction history yet. Your bookings and payment receipts will appear here.",
                "Belum ada riwayat transaksi. Pesanan dan bukti pembayaran Anda akan tampil di sini."
              )}
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {displayList.map((booking) => {
            const orderCode = formatEscrowOrderCode(booking.id);
            const isCurrent = Boolean(
              activeBookingId && booking.id === activeBookingId
            );
            const statusMeta = getBookingStatusMeta(booking.status, locale);
            const fundPos = getEscrowFundPosition({
              bookingStatus: booking.status,
              transactions: booking.escrow_transactions,
              totalQuote: booking.total_quote,
              role,
              locale,
            });
            const issueSummary =
              booking.service_request?.ai_triage_json?.issue_summary ||
              booking.service_request?.description ||
              tr("Home Repair Visit", "Kunjungan Perbaikan Rumah");
            const counterpartName =
              role === "technician"
                ? homeownerProfile.fullName || tr("Homeowner", "Pemilik Rumah")
                : booking.technician?.full_name ||
                  tr("Verified Pro", "Teknisi Terverifikasi");
            const updatedShort =
              formatDateTimeLocale(
                locale,
                booking.updated_at || booking.created_at,
                {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }
              ) || "";

            return (
              <article
                key={booking.id}
                data-testid={`${role}-history-item-${orderCode}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11.5px] font-extrabold text-[var(--text-primary)]">
                        #{orderCode}
                      </span>
                      {isCurrent && (
                        <span className="rounded bg-[var(--accent-tint)] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[var(--accent-primary)]">
                          {tr("Active", "Aktif")}
                        </span>
                      )}
                      {updatedShort && (
                        <span className="text-[10.5px] text-[var(--text-subtle)]">
                          · {updatedShort}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-[13px] font-bold text-[var(--text-primary)]">
                      {localizeComplaint(locale, issueSummary)}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {counterpartName} · {statusMeta.shortLabel}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                      {formatRupiahLocale(locale, fundPos.totalProtected)}
                    </div>
                    <span
                      className={`mt-1 inline-flex rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold ${toneBadgeClasses(fundPos.tone)}`}
                    >
                      {fundPos.badge}
                    </span>
                  </div>
                </div>

                {/* Clear Escrow Fund Position Line */}
                <div
                  data-testid={`${role}-history-escrow-status`}
                  className={`mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold leading-snug ${toneCalloutClasses(fundPos.tone)}`}
                >
                  {fundPos.isMediationPaused ? (
                    <AlertTriangle
                      size={12}
                      strokeWidth={2}
                      className="mt-0.5 shrink-0"
                    />
                  ) : fundPos.isHoldWindow48h ? (
                    <Clock size={12} strokeWidth={2} className="mt-0.5 shrink-0" />
                  ) : (
                    <ShieldCheck
                      size={12}
                      strokeWidth={2}
                      className="mt-0.5 shrink-0"
                    />
                  )}
                  <span>{fundPos.headline}</span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {fundPos.stage1Amount > 0
                      ? fundPos.stage2Amount > 0
                        ? tr(
                            `Stage 1 ${formatRupiahLocale(locale, fundPos.stage1Amount)} + Stage 2 ${formatRupiahLocale(locale, fundPos.stage2Amount)}`,
                            `Tahap 1 ${formatRupiahLocale(locale, fundPos.stage1Amount)} + Tahap 2 ${formatRupiahLocale(locale, fundPos.stage2Amount)}`
                          )
                        : tr(
                            `Stage 1 ${formatRupiahLocale(locale, fundPos.stage1Amount)}${fundPos.consultCreditApplied ? " (consult credit)" : ""}`,
                            `Tahap 1 ${formatRupiahLocale(locale, fundPos.stage1Amount)}${fundPos.consultCreditApplied ? " (kredit konsultasi)" : ""}`
                          )
                      : tr("Awaiting Stage 1 payment", "Menunggu pembayaran Tahap 1")}
                  </span>
                  <button
                    type="button"
                    data-testid={`open-receipt-btn-${orderCode}`}
                    onClick={() => setSelectedBooking(booking)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <FileText size={12} strokeWidth={1.9} />
                    <span>{tr("Receipt", "Rincian")}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BookingReceiptSheet
        open={selectedBooking !== null}
        onClose={() => setSelectedBooking(null)}
        booking={selectedBooking}
        role={role}
        homeownerDisplayName={homeownerProfile.fullName}
      />
    </section>
  );
}
