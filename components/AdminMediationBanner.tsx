"use client";

import React from "react";
import { CheckCircle2, MessageSquare, ShieldCheck } from "lucide-react";
import type { AdminMediationRecord, BookingStatus } from "@/types/database";
import { useLanguage } from "@/components/LanguageProvider";
import { formatDateTimeLocale } from "@/lib/demoLocalization";
import type { Locale } from "@/lib/i18n";

interface AdminMediationBannerProps {
  mediation?: AdminMediationRecord | null;
  dbStatus?: BookingStatus | null;
  role: "homeowner" | "technician";
  onOpenChat?: () => void;
}

function formatShortTime(locale: Locale, iso: string): string {
  return formatDateTimeLocale(locale, iso, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function resolveFriendlyActorName(actor: unknown): string | null {
  if (typeof actor === "string") {
    const trimmed = actor.trim();
    if (!trimmed || trimmed.startsWith("{") || trimmed.startsWith("[")) {
      return null;
    }
    return trimmed;
  }
  if (actor && typeof actor === "object" && !Array.isArray(actor)) {
    const rec = actor as Record<string, unknown>;
    if (typeof rec.name === "string" && rec.name.trim()) {
      return rec.name.trim();
    }
  }
  return null;
}

export function AdminMediationBanner({
  mediation,
  dbStatus,
  role,
  onOpenChat,
}: AdminMediationBannerProps) {
  const { tr, locale } = useLanguage();
  const rawNotes = Array.isArray(mediation?.notes) ? mediation.notes : [];
  const forbiddenChannel =
    role === "homeowner" ? "support_technician" : "support_homeowner";
  const notes = rawNotes.filter((entry) => entry.channel !== forbiddenChannel);
  const decision = mediation?.decision ?? null;
  const hasContent =
    Boolean(decision) || notes.length > 0 || dbStatus === "UNDER_CS_REVIEW";

  if (!hasContent) return null;

  const isReleased = decision === "RELEASED_TO_TECHNICIAN";
  const isRefunded = decision === "REFUNDED_TO_HOMEOWNER";
  const isResolved = isReleased || isRefunded;

  const statusBadgeLabel = isReleased
    ? tr("Resolved · Released to Technician", "Selesai · Dana ke Teknisi")
    : isRefunded
      ? tr("Resolved · Refunded to Homeowner", "Selesai · Dana Kembali ke Pemilik Rumah")
      : tr("Mediation Active", "Mediasi Berjalan");

  const statusBadgeClass = isResolved
    ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
    : "border-[var(--warning-border)] bg-[var(--warning-bg-soft)] text-[var(--warning-fg)]";

  const outcomeSummary = isReleased
    ? role === "technician"
      ? tr(
          "ToolMate Admin resolved this dispute and released the held payout to your account.",
          "Admin ToolMate sudah menyelesaikan kendala ini dan mencairkan dana ke akun Anda."
        )
      : tr(
          "ToolMate Admin reviewed both sides and released the held repair payment to the technician.",
          "Admin ToolMate sudah meninjau kedua pihak dan mencairkan dana perbaikan ke teknisi."
        )
    : isRefunded
      ? role === "homeowner"
        ? tr(
            "ToolMate Admin resolved this dispute and refunded your held payment.",
            "Admin ToolMate sudah menyelesaikan kendala ini dan mengembalikan dana Anda."
          )
        : tr(
            "ToolMate Admin reviewed both sides and issued a refund to the homeowner.",
            "Admin ToolMate sudah meninjau kedua pihak dan mengembalikan dana ke pemilik rumah."
          )
      : tr(
          "ToolMate Admin is reviewing this dispute. Your payment stays safely protected.",
          "Admin ToolMate sedang meninjau kendala ini. Dana Anda tetap terlindungi."
        );

  const recentNotes = notes.slice(-3);
  const mediationRecord = mediation as
    | (AdminMediationRecord & { mediation_by?: unknown })
    | null
    | undefined;
  const resolvedByName = resolveFriendlyActorName(
    mediationRecord?.resolved_by ?? mediationRecord?.mediation_by
  );

  return (
    <section
      data-testid="admin-mediation-update-panel"
      className="space-y-2.5 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-card)] p-3.5 text-left"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
            {isResolved ? (
              <CheckCircle2 size={15} strokeWidth={2} />
            ) : (
              <ShieldCheck size={15} strokeWidth={2} />
            )}
          </span>
          <h3 className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
            {tr("Admin Mediation Update", "Kabar Mediasi Admin")}
          </h3>
        </div>
        <span
          className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10.5px] font-bold ${statusBadgeClass}`}
        >
          {statusBadgeLabel}
        </span>
      </div>

      <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
        {outcomeSummary}
      </p>

      {mediation?.decision_note && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[12px] text-[var(--text-primary)]">
          <span className="font-bold">
            {tr("Official Decision Note:", "Catatan Keputusan Resmi:")}
          </span>{" "}
          <span>{mediation.decision_note}</span>
          {(resolvedByName || mediation.decided_at) && (
            <div className="mt-0.5 text-[10.5px] text-[var(--text-subtle)]">
              {resolvedByName
                ? tr(`Reviewed by ${resolvedByName}`, `Ditinjau oleh ${resolvedByName}`)
                : ""}
              {resolvedByName && mediation.decided_at ? " · " : ""}
              {mediation.decided_at
                ? tr(
                    `Updated ${formatShortTime(locale, mediation.decided_at)}`,
                    `Diperbarui ${formatShortTime(locale, mediation.decided_at)}`
                  )
                : ""}
            </div>
          )}
        </div>
      )}

      {!mediation?.decision_note && resolvedByName && (
        <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
          {tr(`Reviewed by ${resolvedByName}`, `Ditinjau oleh ${resolvedByName}`)}
        </div>
      )}

      {recentNotes.length > 0 && (
        <div className="space-y-1.5">
          {recentNotes.map((entry) => {
            const actorLabel =
              resolveFriendlyActorName(entry.sent_by) ||
              entry.sender_name ||
              tr("ToolMate Admin", "Admin ToolMate");
            return (
              <div
                key={entry.id}
                className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-2 text-[12px] text-[var(--text-primary)]"
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-[var(--accent-primary)]">
                  <span>{actorLabel}</span>
                  <span className="text-[var(--text-subtle)]">
                    {formatShortTime(locale, entry.created_at)}
                  </span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words leading-snug">
                  {entry.message}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {onOpenChat && (
        <button
          type="button"
          data-testid="mediation-open-order-chat-btn"
          onClick={onOpenChat}
          className="tm-tactile flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <MessageSquare
            size={13}
            strokeWidth={2}
            className="text-[var(--accent-primary)]"
          />
          <span>{tr("Open Admin Support Chat", "Buka Chat Tim Bantuan")}</span>
        </button>
      )}
    </section>
  );
}
