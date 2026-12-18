"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import { MessageSquareWarning, ShieldAlert, Star } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  computeTechnicianReviewSummary,
  hasOwnBaselineReviews,
  LOCAL_REVIEWS_STORAGE_KEY,
  loadLocalDynamicReviews,
} from "@/lib/technicianReviews";
import { formatDateTimeLocale, localizeComplaint } from "@/lib/demoLocalization";
import type { AdminMediationDecision, DynamicCustomerReview, TradeCategory } from "@/types/database";

export interface AdminTechReportItem {
  bookingId: string;
  orderCode: string;
  category: string;
  reason: string;
  status: string;
  decision?: AdminMediationDecision | null;
  updatedAt: string;
}

interface AdminTechPerformancePanelProps {
  techId: string;
  tradeCategory: TradeCategory;
  rating: number;
  jobsCount: number;
  /** Disputes / issue reports filed against this technician. */
  reports: AdminTechReportItem[];
  /** Current account sanction (rejection or revoked verification), if any. */
  sanction: { kind: "revoked" | "rejected"; reason: string; at?: string | null } | null;
}

const EMPTY_REVIEWS: DynamicCustomerReview[] = [];
let cachedRaw: string | null = null;
let cachedReviews: DynamicCustomerReview[] = EMPTY_REVIEWS;

function readLocalReviews(): DynamicCustomerReview[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(LOCAL_REVIEWS_STORAGE_KEY);
  } catch {
    return EMPTY_REVIEWS;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedReviews = raw ? loadLocalDynamicReviews() : EMPTY_REVIEWS;
  }
  return cachedReviews;
}

function subscribeStorage(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

const RESOLVED_STATUSES = new Set(["COMPLETED", "HANDOVER_COMPLETED", "REFUNDED", "CANCELLED"]);

export function AdminTechPerformancePanel({
  techId,
  tradeCategory,
  rating,
  jobsCount,
  reports,
  sanction,
}: AdminTechPerformancePanelProps) {
  const { locale, tr } = useLanguage();
  const localReviews = useSyncExternalStore(
    subscribeStorage,
    readLocalReviews,
    () => EMPTY_REVIEWS
  );

  const summary = useMemo(() => {
    const live = localReviews.filter((r) => r.technician_id === techId);
    // New technicians without completed jobs only show reviews they actually received.
    if (jobsCount <= 0 && live.length === 0) return null;
    const result = computeTechnicianReviewSummary({
      techId,
      baselineRating: rating,
      baselineCount: Math.max(0, jobsCount),
      submittedReviews: live,
      tradeCategory,
    });
    // Written reviews: only this technician's own (no category sample text from other pros).
    return hasOwnBaselineReviews(techId)
      ? result
      : { ...result, reviews: result.reviews.filter((r) => live.some((l) => l.id === r.id)) };
  }, [localReviews, techId, rating, jobsCount, tradeCategory]);

  const lowRatings = summary ? summary.distribution[1] + summary.distribution[2] : 0;
  const openReports = reports.filter((r) => !RESOLVED_STATUSES.has(r.status)).length;
  const numberFmt = (n: number) =>
    n.toLocaleString(locale === "id" ? "id-ID" : "en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  const dateFmt = (iso: string) =>
    formatDateTimeLocale(locale, iso, { day: "2-digit", month: "short", year: "numeric" }) || "—";

  const decisionLabel = (r: AdminTechReportItem) => {
    if (r.decision === "RELEASED_TO_TECHNICIAN") {
      return tr("Closed · paid to technician", "Selesai · dana ke teknisi");
    }
    if (r.decision === "REFUNDED_TO_HOMEOWNER") {
      return tr("Closed · refunded to homeowner", "Selesai · dana ke pemilik rumah");
    }
    return RESOLVED_STATUSES.has(r.status)
      ? tr("Closed", "Selesai")
      : tr("Under mediation", "Sedang dimediasi");
  };

  return (
    <section
      data-testid="admin-tech-performance-panel"
      className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left text-[12px]"
    >
      {/* Customer reviews */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
            {tr("Customer Reviews", "Ulasan Pelanggan")}
          </h3>
          {summary && (
            <span className="inline-flex items-center gap-1 font-bold text-[var(--text-primary)]">
              <Star size={13} className="fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
              {numberFmt(summary.averageRating)}
              <span className="font-semibold text-[var(--text-secondary)]">
                ({tr(`${summary.totalReviews} reviews`, `${summary.totalReviews} ulasan`)})
              </span>
            </span>
          )}
        </div>

        {!summary ? (
          <p className="mt-1 text-[var(--text-secondary)]">
            {tr("No customer reviews yet.", "Belum ada ulasan pelanggan.")}
          </p>
        ) : (
          <>
            <div className="mt-2 space-y-1" aria-label={tr("Rating distribution", "Sebaran rating")}>
              {([5, 4, 3, 2, 1] as const).map((star) => (
                <div key={star} className="flex items-center gap-2">
                  <span className="w-6 shrink-0 font-semibold text-[var(--text-secondary)]">{star}★</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                    <span
                      className={`block h-full rounded-full ${star <= 2 ? "bg-[var(--accent-primary)]" : "bg-[#F59E0B]"}`}
                      style={{ width: `${summary.percentages[star]}%` }}
                    />
                  </span>
                  <span className="w-7 shrink-0 text-right font-semibold text-[var(--text-secondary)]">
                    {summary.distribution[star]}
                  </span>
                </div>
              ))}
            </div>
            {lowRatings > 0 && (
              <p className="mt-1.5 font-semibold text-[var(--warning-fg)]">
                {tr(
                  `${lowRatings} low rating(s) of 1–2 stars`,
                  `${lowRatings} rating rendah (1–2 bintang)`
                )}
              </p>
            )}
            {summary.reviews.length === 0 && (
              <p className="mt-1.5 text-[var(--text-secondary)]">
                {tr("No written reviews yet.", "Belum ada ulasan tertulis.")}
              </p>
            )}
            <ul className="mt-2 space-y-1.5">
              {summary.reviews.slice(0, 3).map((rev) => (
                <li
                  key={rev.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[var(--text-primary)]">
                      {rev.author_name}
                      {rev.area ? ` · ${rev.area}` : ""}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[var(--text-primary)]">
                      {rev.rating}
                      <Star size={11} className="fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                    </span>
                  </div>
                  {rev.comment && (
                    <p className="mt-0.5 text-[var(--text-secondary)]">{rev.comment}</p>
                  )}
                  <div className="mt-0.5 text-[10.5px] text-[var(--text-subtle)]">
                    {dateFmt(rev.created_at)}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Reports & sanctions */}
      <div className="border-t border-[var(--border-divider)] pt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
            {tr("Reports & Sanctions", "Riwayat Laporan & Sanksi")}
          </h3>
          <span className="font-semibold text-[var(--text-secondary)]">
            {tr(
              `${reports.length} reports · ${openReports} open`,
              `${reports.length} laporan · ${openReports} aktif`
            )}
          </span>
        </div>

        {sanction && (
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2.5 py-2">
            <ShieldAlert size={14} className="mt-0.5 shrink-0 text-[var(--danger-fg)]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="font-bold text-[var(--danger-title)]">
                {sanction.kind === "revoked"
                  ? tr("Verification revoked", "Verifikasi dicabut")
                  : tr("Application rejected", "Pendaftaran ditolak")}
                {sanction.at ? ` · ${dateFmt(sanction.at)}` : ""}
              </div>
              <p className="mt-0.5 text-[var(--text-primary)]">{sanction.reason}</p>
            </div>
          </div>
        )}

        {reports.length === 0 && !sanction ? (
          <p className="mt-1 text-[var(--text-secondary)]">
            {tr("No reports or sanctions on record.", "Belum ada laporan atau sanksi.")}
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {reports.map((r) => (
              <li
                key={r.bookingId}
                className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2"
              >
                <MessageSquareWarning
                  size={14}
                  className="mt-0.5 shrink-0 text-[var(--warning-fg)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px]">
                    <span className="font-bold text-[var(--text-primary)]">
                      #{r.orderCode} · {localizeComplaint(locale, r.category)}
                    </span>
                    <span className="text-[var(--text-subtle)]">{dateFmt(r.updatedAt)}</span>
                  </div>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {localizeComplaint(locale, r.reason)}
                  </p>
                  <div className="mt-0.5 text-[10.5px] font-bold text-[var(--text-primary)]">
                    {decisionLabel(r)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
