"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  ChevronLeft,
  ShieldCheck,
  Star,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { SonarRebookButton } from "@/components/SonarRebookButton";
import { RouteStateGuard } from "@/components/RouteStateGuard";
import { UserAvatar } from "@/components/UserAvatar";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  getRouteMismatchRedirect,
  hasRealHandoverReport,
} from "@/lib/bookingRoutes";
import { useLiveSync } from "@/lib/useLiveSync";
import type { TechnicianDirectoryItem } from "@/lib/demoFallback";

export default function BookingFallbackPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const {
    hydrated,
    activeBookingId,
    selectedTechId,
    selectedTechName,
    triageResult,
    liveBooking,
    liveTechnicians,
    isMutating,
    refreshTechnicians,
    refreshBookings,
    rebookWithTechnician,
    cancelAndRefundBooking,
    startNewRepair,
  } = useDemoApp();

  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [refunding, setRefunding] = useState(false);
  const [refundedDone, setRefundedDone] = useState(false);
  const [bookingsSynced, setBookingsSynced] = useState(false);
  const [techsLoaded, setTechsLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dbStatus = liveBooking?.status ?? null;
  const hasHandoverReport = Boolean(
    liveBooking?.escrow_transactions?.some((tx) =>
      hasRealHandoverReport(tx.diagnostic_handover_report)
    )
  );
  const mismatch = getRouteMismatchRedirect("/bookings/fallback", dbStatus, {
    disputeOrigin: liveBooking?.issue_report?.dispute_origin ?? null,
    issuePreviousStatus: liveBooking?.issue_report?.previous_status ?? null,
    hasHandoverReport,
  });

  const isBookingNonTerminal = Boolean(
    dbStatus &&
      dbStatus !== "COMPLETED" &&
      dbStatus !== "HANDOVER_COMPLETED" &&
      dbStatus !== "REFUNDED" &&
      dbStatus !== "CANCELLED"
  );

  useLiveSync({
    enabled:
      hydrated &&
      bookingsSynced &&
      isBookingNonTerminal &&
      !refundedDone &&
      !refunding &&
      submittingId === null,
    intervalMs: 4500,
    onSync: async () => {
      await refreshBookings("homeowner", { silent: true, throwOnError: true });
    },
  });

  async function handleCancelAndRefund() {
    if (refunding || isMutating) return;
    setErrorMsg(null);
    setRefunding(true);
    const res = await cancelAndRefundBooking();
    setRefunding(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not process instant refund right now.");
      return;
    }
    setRefundedDone(true);
  }

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    void (async () => {
      try {
        await Promise.all([
          refreshBookings("homeowner"),
          refreshTechnicians(triageResult.trade_category || "all"),
        ]);
      } finally {
        if (!cancelled) {
          setBookingsSynced(true);
          setTechsLoaded(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, refreshBookings, refreshTechnicians, triageResult.trade_category]);

  const excludedTechId = liveBooking?.technician_id || selectedTechId;
  const activeCategory =
    liveBooking?.service_request?.ai_triage_json?.trade_category ||
    triageResult.trade_category;

  const candidates = useMemo<
    Array<{
      tech: TechnicianDirectoryItem;
      slotId: string;
      slotLabel: string;
    }>
  >(() => {
    const source: TechnicianDirectoryItem[] = liveTechnicians;
    const sameCategory = source.filter(
      (t) => t.trade_category === activeCategory && t.id !== excludedTechId
    );
    const others =
      sameCategory.length > 0
        ? sameCategory
        : source.filter((t) => t.id !== excludedTechId);

    return others
      .map((tech) => {
        const freeSlot = tech.slots.find(
          (s) => !s.is_locked && !s.has_active_booking && s.is_available !== false
        );
        if (!freeSlot) return null;
        return {
          tech,
          slotId: freeSlot.id,
          slotLabel: freeSlot.label,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 2);
  }, [liveTechnicians, excludedTechId, activeCategory]);

  const primaryCandidate = candidates[0] ?? null;
  const secondaryCandidate = candidates[1] ?? null;
  const readyForGuard = hydrated && bookingsSynced;

  async function handleRebook(candidate: {
    tech: TechnicianDirectoryItem;
    slotId: string;
    slotLabel: string;
  }) {
    if (submittingId) return;
    setSubmittingId(candidate.tech.id);
    setErrorMsg(null);
    const res = await rebookWithTechnician({
      id: candidate.tech.id,
      name: candidate.tech.name,
      initials: candidate.tech.initials,
      rating: candidate.tech.rating,
      distanceKm: candidate.tech.distance_km,
      slotId: candidate.slotId,
      slotLabel: candidate.slotLabel,
    });
    setSubmittingId(null);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to transfer booking to selected technician.");
      return;
    }
    router.push("/bookings");
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8">
      {/* Top Row (leaves right clearance for Demo pill) */}
      <div className="flex items-center justify-between gap-2 pr-[84px]">
        <Link
          href="/bookings"
          aria-label="Back to bookings"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 text-[11.5px] font-bold text-[var(--success-fg)]">
          <ShieldCheck size={13} strokeWidth={1.75} />
          <span>{t("bookings.feeProtected")}</span>
        </span>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[var(--text-primary)]">
        {t("refund.fallbackTitle")}
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Handy Reassurance */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <div className="flex items-start gap-3">
            <HandyMascot pose="talking" size={60} className="shrink-0" />
            <div>
              <div className="font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                {t("refund.fallbackSafeTitle")}
              </div>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                {selectedTechName} did not confirm in time or declined.{" "}
                {t("refund.fallbackBody")}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-[12px] font-semibold text-[var(--danger-title)]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </section>

        {/* Backup Technicians from Live Supabase Directory */}
        <div className="space-y-3">
          {!(readyForGuard && mismatch.mismatch) &&
            !refundedDone &&
            dbStatus !== "REFUNDED" && (
            <>
              {primaryCandidate ? (
                <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <UserAvatar
                  src={resolveTechnicianAvatarUrl(
                    primaryCandidate.tech.id,
                    primaryCandidate.tech.avatar_url
                  )}
                  name={primaryCandidate.tech.name}
                  initials={primaryCandidate.tech.initials}
                  size="lg"
                  tone="dark"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-display text-[15px] font-extrabold text-[var(--text-primary)]">
                      {primaryCandidate.tech.name}
                    </span>
                    <span
                      title="3-Tier Verified"
                      className="inline-flex shrink-0 items-center"
                    >
                      <BadgeCheck
                        aria-label="3-Tier Verified"
                        strokeWidth={2}
                        className="h-4 w-4 shrink-0 text-[var(--success-fg)]"
                      />
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                    <Star
                      size={12}
                      strokeWidth={1.75}
                      className="fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span className="font-semibold text-[var(--text-primary)]">
                      {primaryCandidate.tech.rating.toFixed(1)}
                    </span>
                    <span>
                      · {primaryCandidate.tech.distance_km.toFixed(1)} km · Slot{" "}
                      {primaryCandidate.slotLabel}
                    </span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
                Recommended
              </span>
            </div>

            <div className="mt-3.5">
              <SonarRebookButton
                disabled={submittingId !== null}
                label={
                  submittingId === primaryCandidate.tech.id
                    ? "Rebooking..."
                    : `1-Tap Rebook ${primaryCandidate.tech.name}`
                }
                onClick={() => handleRebook(primaryCandidate)}
              />
            </div>
          </section>
              ) : techsLoaded ? (
                <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
                  <div className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                    No backup technicians open nearby right now
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                    No other specialists in your area have an open slot at this moment. You can claim an instant full refund of your Rp 35,000 inspection fee below.
                  </p>
                </section>
              ) : null}

          {secondaryCandidate && (
            <section className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar
                  src={resolveTechnicianAvatarUrl(
                    secondaryCandidate.tech.id,
                    secondaryCandidate.tech.avatar_url
                  )}
                  name={secondaryCandidate.tech.name}
                  initials={secondaryCandidate.tech.initials}
                  size="md"
                  tone="dark"
                />
                <div className="min-w-0">
                  <div className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                    {secondaryCandidate.tech.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                    <Star
                      size={12}
                      strokeWidth={1.75}
                      className="fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span className="font-semibold text-[var(--text-primary)]">
                      {secondaryCandidate.tech.rating.toFixed(1)}
                    </span>
                    <span className="truncate">
                      · {secondaryCandidate.tech.distance_km.toFixed(1)} km ·{" "}
                      {secondaryCandidate.slotLabel}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={submittingId !== null}
                onClick={() => handleRebook(secondaryCandidate)}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
              >
                {submittingId === secondaryCandidate.tech.id
                  ? "Switching..."
                  : "Select"}
              </button>
            </section>
          )}
            </>
          )}

          {!refundedDone && readyForGuard && mismatch.mismatch ? (
            <RouteStateGuard
              currentLabel={mismatch.targetLabel}
              targetHref={mismatch.targetHref}
              autoRedirectMs={2000}
            />
          ) : refundedDone || dbStatus === "REFUNDED" ? (
            <section className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <p className="font-display text-[15px] font-bold text-[var(--success-fg)]">
                Instant Full Refund Processed
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                Your Rp 35,000 inspection fee has been refunded in full to your
                original payment method (never locked in a wallet balance), and
                the time slot was released.
              </p>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    startNewRepair();
                    router.push("/scan");
                  }}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[13.5px] font-bold text-white"
                >
                  Book a New Repair
                </button>
                <Link
                  href="/home"
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13px] font-bold text-[var(--text-primary)]"
                >
                  Back to Home
                </Link>
              </div>
            </section>
          ) : (
            <>
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  disabled={refunding || submittingId !== null || isMutating}
                  onClick={() => void handleCancelAndRefund()}
                  className={`flex h-11 w-full items-center justify-center rounded-xl px-4 font-display text-[13px] font-bold transition-colors disabled:opacity-60 ${
                    techsLoaded && !primaryCandidate
                      ? "bg-[var(--accent-primary)] text-white"
                      : "border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {refunding
                    ? "Processing Refund..."
                    : t("refund.cancelAndRefundBtn")}
                </button>

                <div className="pt-0.5 text-center">
                  <Link
                    href={
                      activeBookingId
                        ? `/technicians?rebook=1&bookingId=${encodeURIComponent(activeBookingId)}`
                        : "/technicians?rebook=1"
                    }
                    className="text-[12.5px] font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
                  >
                    Browse All Verified Technicians
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
