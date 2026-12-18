"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  Compass,
  MapPin,
  ShieldCheck,
  Star,
  Users,
  Wrench,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { UserAvatar } from "@/components/UserAvatar";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import {
  localizeExperience,
  localizeRelativeDate,
  localizeSpecialty,
  localizeUiText,
} from "@/lib/demoLocalization";
import {
  getTechnicianCertificationBadge,
  resolveTechnicianVerification,
} from "@/lib/technicianTrust";
import { resolveTechnicianExperienceYears } from "@/lib/technicianExperience";
import {
  computeTechnicianReviewSummary,
  formatRelativeReviewDate,
  sortTechnicianReviews,
  type ReviewSortMode,
} from "@/lib/technicianReviews";
import { DEFAULT_PILOT_TECH_RADIUS_KM } from "@/lib/technicianLocation";
import type { TechnicianDirectoryItem } from "@/lib/demoFallback";

interface TechnicianTrustSheetProps {
  open: boolean;
  technician: TechnicianDirectoryItem | null;
  onSelect?: () => void;
  onClose: () => void;
}

const SORT_OPTIONS: { id: ReviewSortMode; label: string }[] = [
  { id: "latest", label: "Latest" },
  { id: "highest", label: "Highest" },
  { id: "lowest", label: "Lowest" },
];

export function TechnicianTrustSheet({
  open,
  technician,
  onSelect,
  onClose,
}: TechnicianTrustSheetProps) {
  const { locale, t, tr } = useLanguage();
  const { dynamicReviews } = useDemoApp();
  const [sortBy, setSortBy] = useState<ReviewSortMode>("latest");
  const [showAllReviews, setShowAllReviews] = useState(false);

  const trust = technician
    ? resolveTechnicianVerification(
        technician.id,
        technician.verification_tier,
        technician.verification_profile,
        technician.area,
        technician.jobs_count
      )
    : null;

  const profile = trust?.verification_profile ?? null;
  const certBadge = getTechnicianCertificationBadge(profile);
  const avatarUrl = technician
    ? resolveTechnicianAvatarUrl(technician.id, technician.avatar_url)
    : undefined;
  const serviceRadiusKm =
    technician?.service_radius_km ?? DEFAULT_PILOT_TECH_RADIUS_KM;
  const experienceYears = technician
    ? resolveTechnicianExperienceYears(
        technician.id,
        technician.verification_profile,
        technician.experience_years,
        technician.is_demo_account ??
          (!technician.email ||
            technician.email.toLowerCase().endsWith("@toolmate.demo"))
      )
    : null;

  const reviewSummary = useMemo(() => {
    if (!technician) return null;
    const submitted = [
      ...dynamicReviews.filter((r) => r.technician_id === technician.id),
      ...(technician.recent_reviews ?? []),
    ];
    return computeTechnicianReviewSummary({
      techId: technician.id,
      baselineRating: technician.rating,
      baselineCount: technician.jobs_count,
      submittedReviews: submitted,
      tradeCategory: technician.trade_category,
    });
  }, [dynamicReviews, technician]);

  const sortedReviews = useMemo(() => {
    if (!reviewSummary) return [];
    return sortTechnicianReviews(reviewSummary.reviews, sortBy);
  }, [reviewSummary, sortBy]);

  const visibleReviews = showAllReviews
    ? sortedReviews
    : sortedReviews.slice(0, 3);

  return (
    <FloatingBottomSheet
      open={open && technician !== null}
      onClose={() => {
        setShowAllReviews(false);
        setSortBy("latest");
        onClose();
      }}
      title={technician ? technician.name : tr("Technician Profile", "Profil Teknisi")}
      subtitle={
        technician
          ? `${localizeSpecialty(locale, technician.specialty)}${
              experienceYears
                ? ` · ${locale === "id" ? `Pengalaman ${localizeExperience("id", experienceYears)}` : experienceYears}`
                : ""
            }`
          : undefined
      }
      ariaLabel={tr("Technician profile, verification, and reviews", "Profil, verifikasi, dan ulasan teknisi")}
      footer={
        onSelect && technician ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 font-display text-[13.5px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              {t("common.close")}
            </button>
            <button
              type="button"
              onClick={onSelect}
              className="tm-tactile flex h-11 flex-[1.6] items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[13.5px] font-bold text-white"
            >
              {tr(`Select ${technician.name}`, `Pilih ${technician.name}`)}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="tm-tactile flex h-11 w-full items-center justify-center rounded-xl bg-[var(--bg-header)] px-4 text-center font-display text-[13.5px] font-bold text-white"
          >
            {tr("Done", "Selesai")}
          </button>
        )
      }
    >
      {profile && technician && reviewSummary && (
        <div className="space-y-3 text-left">
          {/* Technician Avatar & Quick Summary */}
          <section className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <UserAvatar
              src={avatarUrl}
              name={technician.name}
              initials={technician.initials}
              size="xl"
              tone="dark"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate font-display text-[15.5px] font-extrabold text-[var(--text-primary)]">
                  {technician.name}
                </span>
                {certBadge && (
                  <span className="inline-flex shrink-0 items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)]">
                    {certBadge}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                {localizeSpecialty(locale, technician.specialty)}
                {experienceYears
                  ? ` · ${locale === "id" ? `Pengalaman ${localizeExperience("id", experienceYears)}` : experienceYears}`
                  : ""}{" "}
                · {technician.area}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] font-semibold">
                <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                  <Star
                    size={12}
                    strokeWidth={1.75}
                    className="fill-[#F59E0B] text-[#F59E0B]"
                  />
                  <span>
                    {reviewSummary.averageRating.toFixed(1)} (
                    {reviewSummary.totalReviews} {tr("reviews", "ulasan")})
                  </span>
                </span>
                <span className="text-[var(--text-subtle)]">·</span>
                <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                  <Compass
                    size={12}
                    strokeWidth={1.85}
                    className="text-[var(--accent-primary)]"
                  />
                  <span>{t("profile.coverageUpTo", { km: serviceRadiusKm })}</span>
                </span>
              </div>
            </div>
          </section>

          {/* Tier 1: Identity Verified */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
                  <ShieldCheck size={15} strokeWidth={1.9} />
                </span>
                <div>
                  <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {tr("Tier 1 · Identity Verified", "Lapis 1 · Identitas Terverifikasi")}
                  </div>
                  <div className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                    {profile.tier1_identity.ktp_verified
                      ? tr("KTP Identity & Selfie Verified", "KTP & Selfie Terverifikasi")
                      : tr("Identity Pending", "Menunggu Verifikasi Identitas")}
                  </div>
                </div>
              </div>
              {profile.tier1_identity.ktp_verified && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#15803D]/30 bg-[var(--success-bg)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--success-fg)]">
                  <BadgeCheck size={11} strokeWidth={2} />
                  <span>{tr("Verified", "Terverifikasi")}</span>
                </span>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-[12px] text-[var(--text-primary)]">
              <div className="flex items-center gap-1.5">
                <MapPin
                  size={13}
                  strokeWidth={1.75}
                  className="shrink-0 text-[var(--accent-primary)]"
                />
                <span className="text-[var(--text-secondary)]">
                  {tr("Base Area:", "Area Asal:")}
                </span>
                <span className="font-bold">
                  {profile.tier1_identity.domicile_area}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px]">
                <Compass
                  size={12}
                  strokeWidth={1.75}
                  className="shrink-0 text-[var(--text-secondary)]"
                />
                <span className="text-[var(--text-secondary)]">
                  {tr("Service Coverage:", "Jangkauan Layanan:")}
                </span>
                <span className="font-semibold">
                  {tr(`Covers up to ${serviceRadiusKm} km from base`, `Menjangkau hingga ${serviceRadiusKm} km dari area asal`)}
                </span>
              </div>
            </div>
          </section>

          {/* Tier 2: Skills, Certification & Community Vouching */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  <Wrench size={14} strokeWidth={1.9} />
                </span>
                <div>
                  <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                    {tr("Tier 2 · Skills & Community Vouching", "Lapis 2 · Keahlian & Rekomendasi Komunitas")}
                  </div>
                  <div className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                    {tr("Trade Screening & Equipment", "Uji Keahlian & Perlengkapan")}
                  </div>
                </div>
              </div>
              <span className="rounded-md border border-[#15803D]/30 bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--success-fg)]">
                {profile.tier2_competency.trade_screening_score}/100
              </span>
            </div>

            {/* Trade Screening Bar */}
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                <span>{tr("Trade Screening Score", "Skor Uji Keahlian")}</span>
                <span className="font-bold text-[var(--text-primary)]">
                  {profile.tier2_competency.trade_screening_score}/100
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        profile.tier2_competency.trade_screening_score
                      )
                    )}%`,
                  }}
                  className="h-full rounded-full bg-[#15803D]"
                />
              </div>
            </div>

            {/* Tool-Kit Proof */}
            <div className="mt-3">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                {tr("Verified Tool-Kit", "Perlengkapan Kerja Terverifikasi")}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {profile.tier2_competency.tool_kit_items.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <CheckCircle2
                      size={11}
                      strokeWidth={2}
                      className="shrink-0 text-[var(--success-fg)]"
                    />
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Community Vouched / Recommender */}
            <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-[11.5px] leading-snug text-[var(--text-primary)]">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[var(--success-fg)]">
                <Users size={11} strokeWidth={1.85} />
                <span>{tr("Community Vouched", "Direkomendasikan Komunitas")}</span>
              </div>
              <p className="mt-0.5 font-semibold">
                {profile.tier2_competency.local_vouch_source}
              </p>
            </div>

            {/* Optional BNSP / BLK / AKLI Certificate */}
            {profile.tier2_competency.bnsp_certified ? (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-2 text-[11.5px] font-bold text-[var(--success-fg)]">
                <Award size={14} strokeWidth={2} className="shrink-0" />
                <div className="min-w-0">
                  <div>{tr("BNSP Certified", "Sertifikat BNSP")}</div>
                  {profile.tier2_competency.certificate_label && (
                    <div className="text-[11px] font-medium text-[var(--text-primary)]">
                      {profile.tier2_competency.certificate_label}
                    </div>
                  )}
                </div>
              </div>
            ) : profile.tier2_competency.certificate_label ? (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--text-primary)]">
                <Award
                  size={14}
                  strokeWidth={1.85}
                  className="shrink-0 text-[var(--success-fg)]"
                />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-[var(--text-secondary)]">
                    {certBadge || "Trade Certificate"}
                  </div>
                  <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                    {profile.tier2_competency.certificate_label}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Tier 3: Track Record */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
                <Award size={14} strokeWidth={1.9} />
              </span>
              <div>
                <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                  {tr("Tier 3 · Track Record", "Lapis 3 · Rekam Jejak")}
                </div>
                <div className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                  {tr("Verified Jobs", "Pekerjaan Terverifikasi")}
                </div>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-center">
                <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  {Math.max(
                    profile.tier3_track_record.completed_jobs,
                    reviewSummary.totalReviews
                  )}
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[var(--text-secondary)]">
                  {tr("Jobs Done", "Pekerjaan Selesai")}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-center">
                <div className="font-display text-[15px] font-extrabold text-[var(--success-fg)]">
                  {profile.tier3_track_record.dispute_free_rate}%
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[var(--text-secondary)]">
                  {tr("Dispute-Free", "Tanpa Kendala")}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-center">
                <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                  {profile.tier3_track_record.avg_response_minutes}{tr("m", " mnt")}
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[var(--text-secondary)]">
                  {tr("Avg Reply", "Rata-rata Balas")}
                </div>
              </div>
            </div>
          </section>

          {/* Dynamic Ratings, Star Distribution & Reviews */}
          <section
            data-testid="trust-sheet-reviews-section"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                {tr("Verified Homeowners", "Pemilik Rumah Terverifikasi")}
              </div>
              <div className="font-display text-[13.5px] font-extrabold text-[var(--text-primary)]">
                Ratings &amp; Reviews
              </div>
            </div>

            {/* Big Score + 5-to-1 Star Distribution Bar */}
            <div className="mt-2.5 flex items-center gap-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3">
              <div className="shrink-0 text-center">
                <div
                  data-testid="trust-sheet-avg-rating"
                  className="font-display text-[28px] font-extrabold leading-none text-[var(--text-primary)]"
                >
                  {reviewSummary.averageRating.toFixed(1)}
                </div>
                <div className="mt-1 flex items-center justify-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={11}
                      strokeWidth={1.75}
                      className={
                        n <= Math.round(reviewSummary.averageRating)
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-[var(--border-strong)]"
                      }
                    />
                  ))}
                </div>
                <div
                  data-testid="trust-sheet-total-reviews"
                  className="mt-1 text-[11px] font-semibold text-[var(--text-secondary)]"
                >
                  {reviewSummary.totalReviews} reviews
                </div>
              </div>

              <div
                data-testid="trust-sheet-star-distribution"
                className="min-w-0 flex-1 space-y-1"
              >
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const pct = reviewSummary.percentages[star];
                  const count = reviewSummary.distribution[star];
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-1.5 text-[10.5px]"
                    >
                      <span className="inline-flex w-6 shrink-0 items-center justify-end gap-0.5 font-bold tabular-nums text-[var(--text-secondary)]">
                        <span className="w-2.5 text-right">{star}</span>
                        <span aria-hidden="true" className="w-3 text-center leading-none">
                          ★
                        </span>
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
                        />
                      </div>
                      <span className="w-7 shrink-0 text-right font-semibold tabular-nums text-[var(--text-secondary)]">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sort Pills: Latest / Highest / Lowest */}
            <div className="mt-3 flex items-center gap-1.5">
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.id;
                const sortLabel =
                  opt.id === "latest"
                    ? tr("Latest", "Terbaru")
                    : opt.id === "highest"
                      ? tr("Highest", "Tertinggi")
                      : tr("Lowest", "Terendah");
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`review-sort-${opt.id}`}
                    onClick={() => setSortBy(opt.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                      active
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {sortLabel}
                  </button>
                );
              })}
            </div>

            {/* Reviews List (Top 3 default + Show More / Show Less) */}
            <div className="mt-2.5 space-y-2">
              {visibleReviews.map((rev) => (
                <article
                  key={rev.id}
                  data-testid="trust-sheet-review-card"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[12px] font-bold text-[var(--text-primary)]">
                        {rev.author_name}
                      </span>
                      {rev.area && (
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {" "}
                          · {rev.area}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {localizeRelativeDate(locale, formatRelativeReviewDate(rev.created_at, rev.dateLabel))}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={11}
                        strokeWidth={1.75}
                        className={
                          n <= rev.rating
                            ? "fill-[#F59E0B] text-[#F59E0B]"
                            : "text-[var(--border-strong)]"
                        }
                      />
                    ))}
                  </div>

                  {rev.comment && (
                    <p className="mt-1.5 text-[12px] leading-snug text-[var(--text-primary)]">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  )}

                  {rev.tags && rev.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {rev.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[var(--bg-canvas)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-secondary)]"
                        >
                          {localizeUiText(locale, tag)}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>

            {sortedReviews.length > 3 && (
              <button
                type="button"
                data-testid="reviews-show-more-btn"
                onClick={() => setShowAllReviews((v) => !v)}
                className="tm-tactile mt-2.5 flex h-9 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                {showAllReviews
                  ? tr("Show Less", "Tampilkan Lebih Sedikit")
                  : tr(
                      `Show More Reviews (${sortedReviews.length - 3} more)`,
                      `Lihat Ulasan Lainnya (${sortedReviews.length - 3} lagi)`
                    )}
              </button>
            )}
          </section>
        </div>
      )}
    </FloatingBottomSheet>
  );
}
