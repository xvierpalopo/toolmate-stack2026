"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  RefreshCw,
  Star,
} from "lucide-react";
import { DepokMap } from "@/components/DepokMap";
import { TechnicianTrustSheet } from "@/components/TechnicianTrustSheet";
import { ActiveBookingBanner } from "@/components/ActiveBookingBanner";
import { UserAvatar } from "@/components/UserAvatar";
import { useDemoApp } from "@/components/DemoAppProvider";
import { isTechniciansBrowseMode } from "@/lib/bookingRoutes";
import { canUseOnlineConsult, ONLINE_CONSULT_FEE_IDR } from "@/lib/consultSafety";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import { computeTechnicianReviewSummary } from "@/lib/technicianReviews";
import { getTechnicianCertificationBadge } from "@/lib/technicianTrust";
import {
  FALLBACK_TECHNICIANS,
  getFallbackTechniciansForCoords,
  type TechnicianDirectoryItem,
} from "@/lib/demoFallback";
import type { TradeCategory } from "@/types/database";

type CategoryFilter = "all" | TradeCategory;

const FILTER_OPTIONS: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "All Pros" },
  { id: "ac", label: "AC Repair" },
  { id: "plumbing", label: "Plumbing" },
  { id: "electrical", label: "Electrical" },
];

function TechnicianPickerInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryCategory = searchParams.get("category") as TradeCategory | null;
  const queryPreferredTech = searchParams.get("preferredTech")?.trim() || null;
  const queryRequestId = searchParams.get("requestId")?.trim() || null;
  const isRebookMode = searchParams.get("rebook") === "1";
  const carryReportMode = searchParams.get("carryReport") === "1";
  const rawConsultCredit = Number(searchParams.get("consultCredit") || 0);

  const {
    triageResult,
    hasActiveScan,
    preferredTechId,
    setPreferredTechId,
    serviceRequestId,
    setServiceRequestId,
    authFetch,
    userLocation,
    setLocationModalOpen,
    selectedTechId,
    selectedSlotId,
    selectTechnician,
    setSelectedSlotId,
    setSelectedSlotLabel,
    liveTechnicians,
    dynamicReviews,
    techBaseOverrides,
    loadingTechnicians,
    refreshTechnicians,
    liveGpsActive,
    isOutsideDepokPilot,
    nearestServiceHub,
    rebookWithTechnician,
    inspectionReport,
    isMutating,
  } = useDemoApp();
  const [rebooking, setRebooking] = useState(false);
  const [rebookError, setRebookError] = useState<string | null>(null);

  const initialCategory: CategoryFilter =
    queryCategory && ["ac", "plumbing", "electrical"].includes(queryCategory)
      ? queryCategory
      : triageResult.trade_category || "ac";

  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [categoryCache, setCategoryCache] = useState<
    Record<string, TechnicianDirectoryItem[]>
  >({});
  const [displayedCacheKey, setDisplayedCacheKey] = useState<string>("");
  const [settledRequestKey, setSettledRequestKey] = useState<string>("");
  const resolvedPreferredTech = queryPreferredTech || preferredTechId;
  const [pickedId, setPickedId] = useState<string>(
    resolvedPreferredTech || selectedTechId
  );
  const [pickedSlotId, setPickedSlotId] = useState<string>(selectedSlotId);
  const [trustTech, setTrustTech] = useState<TechnicianDirectoryItem | null>(
    null
  );
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [serverCreditEligible, setServerCreditEligible] = useState<boolean | null>(
    null
  );

  const effectiveRequestId = queryRequestId || serviceRequestId;

  useEffect(() => {
    if (queryRequestId && queryRequestId !== serviceRequestId) {
      setServiceRequestId(queryRequestId);
    }
  }, [queryRequestId, serviceRequestId, setServiceRequestId]);

  useEffect(() => {
    if (rawConsultCredit !== ONLINE_CONSULT_FEE_IDR || !effectiveRequestId) {
      return;
    }
    let active = true;
    authFetch(
      `/api/online-consult?requestId=${encodeURIComponent(effectiveRequestId)}`,
      { cache: "no-store" }
    )
      .then((res) => res.json().catch(() => null))
      .then((json: { ok?: boolean; data?: { credit_eligible?: boolean } } | null) => {
        if (!active) return;
        if (json?.ok && typeof json.data?.credit_eligible === "boolean") {
          setServerCreditEligible(json.data.credit_eligible);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authFetch, effectiveRequestId, rawConsultCredit]);

  const coordKey = `${userLocation.coords?.lat ?? "d"}|${userLocation.coords?.lng ?? "d"}|${Object.keys(techBaseOverrides).length}|${Object.values(techBaseOverrides).map((o) => `${o.serviceRadiusKm}:${o.coords.lat}`).join(",")}`;
  const cacheKey = `${category}|${coordKey}`;
  const requestKey = `${cacheKey}|${reloadNonce}`;
  const isSyncing = loadingTechnicians || settledRequestKey !== requestKey;

  useEffect(() => {
    let active = true;
    const categoryFallback = getFallbackTechniciansForCoords(
      userLocation.coords,
      category,
      techBaseOverrides
    );

    refreshTechnicians(category, userLocation.coords)
      .then((list) => {
        if (!active) return;
        const resolved = list;
        setCategoryCache((prev) => ({ ...prev, [cacheKey]: resolved }));
        setDisplayedCacheKey(cacheKey);
        setFetchError(null);
      })
      .catch(() => {
        if (!active) return;
        setCategoryCache((prev) => ({ ...prev, [cacheKey]: categoryFallback }));
        setDisplayedCacheKey(cacheKey);
        setFetchError(
          "Unable to reach technicians API. Showing saved directory."
        );
      })
      .finally(() => {
        if (active) {
          setSettledRequestKey(requestKey);
        }
      });
    return () => {
      active = false;
    };
  }, [
    cacheKey,
    category,
    userLocation.coords,
    techBaseOverrides,
    reloadNonce,
    requestKey,
    refreshTechnicians,
  ]);

  const filteredTechs = useMemo<TechnicianDirectoryItem[]>(() => {
    const cachedTarget = categoryCache[cacheKey];
    if (cachedTarget !== undefined) {
      return cachedTarget;
    }

    const cachedPrev =
      displayedCacheKey && displayedCacheKey.endsWith(`|${coordKey}`)
        ? categoryCache[displayedCacheKey]
        : undefined;
    if (cachedPrev !== undefined) {
      return cachedPrev;
    }

    const filterByCategory = (
      list: TechnicianDirectoryItem[],
      cat: CategoryFilter
    ) => (cat === "all" ? list : list.filter((t) => t.trade_category === cat));

    const fromLive = filterByCategory(liveTechnicians, category);
    if (fromLive.length > 0) {
      return fromLive;
    }

    const fromFallback = getFallbackTechniciansForCoords(
      userLocation.coords,
      category,
      techBaseOverrides
    );
    return fromFallback;
  }, [
    cacheKey,
    category,
    categoryCache,
    coordKey,
    displayedCacheKey,
    liveTechnicians,
    techBaseOverrides,
    userLocation.coords,
  ]);

  const activeTech =
    filteredTechs.find((t) => t.id === pickedId) || filteredTechs[0] || null;
  const hasVisibleTechs = filteredTechs.length > 0 && activeTech !== null;

  const isSlotUnavailable = (slot: TechnicianDirectoryItem["slots"][number]) =>
    slot.is_locked ||
    Boolean(slot.has_active_booking) ||
    slot.is_available === false;

  const pickedSlotObj = activeTech
    ? activeTech.slots.find(
        (s) => s.id === pickedSlotId && !isSlotUnavailable(s)
      ) || activeTech.slots.find((s) => !isSlotUnavailable(s))
    : undefined;

  function handleSelectTech(tech: TechnicianDirectoryItem) {
    setPickedId(tech.id);
    selectTechnician(tech);
    const firstFree = tech.slots.find((s) => !isSlotUnavailable(s));
    if (firstFree) {
      setPickedSlotId(firstFree.id);
      setSelectedSlotId(firstFree.id);
      setSelectedSlotLabel(firstFree.label);
    }
  }

  const hasConsultCredit =
    rawConsultCredit === ONLINE_CONSULT_FEE_IDR &&
    (serverCreditEligible !== null
      ? serverCreditEligible
      : canUseOnlineConsult(triageResult).allowed);

  const preferredConsultantOutOfRadius =
    hasConsultCredit &&
    Boolean(queryPreferredTech) &&
    !isSyncing &&
    filteredTechs.length > 0 &&
    !filteredTechs.some((t) => t.id === queryPreferredTech);

  const browseMode = isTechniciansBrowseMode({
    hasActiveScan,
    isRebookMode,
    carryReportMode,
    hasConsultCredit,
  });

  async function handleContinue() {
    if (!activeTech) return;
    if (browseMode) {
      setPreferredTechId(activeTech.id);
      selectTechnician(activeTech);
      router.push(
        `/scan?preferredTech=${encodeURIComponent(activeTech.id)}&category=${encodeURIComponent(activeTech.trade_category)}`
      );
      return;
    }
    if (!pickedSlotObj || rebooking || isMutating) return;
    if (isRebookMode) {
      setRebookError(null);
      setRebooking(true);
      const res = await rebookWithTechnician({
        id: activeTech.id,
        name: activeTech.name,
        initials: activeTech.initials,
        rating: activeTech.rating,
        distanceKm: activeTech.distance_km,
        slotId: pickedSlotObj.id,
        slotLabel: pickedSlotObj.label,
      });
      setRebooking(false);
      if (!res.ok) {
        setRebookError(res.error || "Could not rebook with this technician.");
        return;
      }
      router.push("/bookings");
      return;
    }
    selectTechnician(activeTech);
    setSelectedSlotId(pickedSlotObj.id);
    setSelectedSlotLabel(pickedSlotObj.label);
    const nextParams = new URLSearchParams();
    if (carryReportMode) nextParams.set("carryReport", "1");
    if (hasConsultCredit) {
      nextParams.set("consultCredit", "15000");
      if (effectiveRequestId) nextParams.set("requestId", effectiveRequestId);
    }
    const qs = nextParams.toString();
    router.push(qs ? `/checkout?${qs}` : "/checkout");
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8">
      {/* Top Row (leaves right clearance for Demo pill) */}
      <div className="flex items-center justify-between gap-2 pr-[84px]">
        <Link
          href={isRebookMode ? "/bookings/fallback" : carryReportMode ? "/bookings/handover" : "/diagnosis"}
          aria-label="Back"
          className="tm-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="tm-tactile inline-flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <MapPin size={14} strokeWidth={1.65} className="shrink-0 text-[var(--accent-primary)]" />
          <span className="truncate">{userLocation.area}</span>
          {liveGpsActive && (
            <span className="shrink-0 rounded border border-[var(--success-border)] bg-[var(--success-bg)] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[var(--success-fg)]">
              Live GPS
            </span>
          )}
        </button>
      </div>

      <div className="mt-3 w-full text-left">
        <h1 className="w-full font-display text-[22px] font-extrabold leading-tight text-[var(--text-primary)]">
          Verified Technicians Nearby
        </h1>
        <p className="mt-1 text-xs leading-[18px] text-[var(--text-secondary)]">
          All pros pass 3-Tier Identity, Competency &amp; Track Record checks
        </p>
      </div>

      <ActiveBookingBanner
        suppress={isRebookMode || carryReportMode}
        className="mt-2.5"
      />

      {hasConsultCredit && (
        <div className="mt-2.5 space-y-1 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-left text-[12px] font-semibold text-[var(--success-fg)]">
          <div>
            Online Consult Credit (-Rp 15,000) active · Pay only Rp 20,000 for on-site inspection.
          </div>
          {preferredConsultantOutOfRadius && (
            <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
              Your online specialist is outside your service area, so your -Rp 15,000 credit still applies to any nearby verified pro below.
            </div>
          )}
        </div>
      )}

      {fetchError && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-left text-[12px] font-semibold text-[var(--warning-title)]">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} strokeWidth={1.75} className="shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#302421]/20 bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)]"
          >
            <RefreshCw size={12} strokeWidth={1.75} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Category Pills (Airbnb Tactile Tabs) */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = category === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategory(opt.id)}
              className={`tm-tab-morph active:scale-[0.97] rounded-lg border px-3 py-1.5 text-[12px] font-bold ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Map & Technician Cards */}
        <div className="space-y-3">
          <DepokMap
            technicians={filteredTechs}
            selectedTechId={activeTech.id}
            onSelectTech={(tech) => handleSelectTech(tech)}
            userLat={userLocation.coords?.lat}
            userLng={userLocation.coords?.lng}
            userAreaLabel={userLocation.area}
            approximatePins={browseMode}
            isLoading={isSyncing}
          />

          {isOutsideDepokPilot && (
            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-left">
              <p className="min-w-0 text-[11.5px] font-medium text-[var(--text-primary)]">
                Showing nearest service hub · {nearestServiceHub.hubName}
              </p>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
              >
                Switch City
              </button>
            </div>
          )}

          <div key={category} className="space-y-2.5">
            {!hasVisibleTechs && !isSyncing && (
              <div
                data-testid="no-tech-in-radius"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
              >
                <p className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
                  No technicians cover this distance yet
                </p>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  Try switching to another category or picking a nearby area in your service hub.
                </p>
              </div>
            )}
            {filteredTechs.map((tech, idx) => {
              const isSelected = tech.id === activeTech.id;
              const openCount = tech.slots.filter(
                (s) => !isSlotUnavailable(s)
              ).length;
              const certBadge = getTechnicianCertificationBadge(
                tech.verification_profile
              );
              const techAvatarUrl = resolveTechnicianAvatarUrl(
                tech.id,
                tech.avatar_url
              );
              const submittedForTech = [
                ...dynamicReviews.filter((r) => r.technician_id === tech.id),
                ...(tech.recent_reviews ?? []),
              ];
              const reviewSummary = computeTechnicianReviewSummary({
                techId: tech.id,
                baselineRating: tech.rating,
                baselineCount: tech.jobs_count,
                submittedReviews: submittedForTech,
                tradeCategory: tech.trade_category,
              });
              const displayRating =
                submittedForTech.length > 0
                  ? reviewSummary.averageRating
                  : tech.rating;
              const displayReviewCount = reviewSummary.totalReviews;

              return (
                <div
                  key={tech.id}
                  style={
                    idx < 4
                      ? ({ "--i": idx } as React.CSSProperties)
                      : undefined
                  }
                  className={`${idx < 4 ? "tm-card-reveal" : ""} rounded-xl border bg-[var(--bg-card)] p-3.5 text-left transition-colors ${
                    isSelected
                      ? "border-[1.5px] border-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)]"
                  }`}
                >
                  {/* Top Row: Left taps open Technician Profile & Verification Sheet; Right taps select technician */}
                  <div className="flex items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTrustTech(tech)}
                      aria-label={`View profile and verification for ${tech.name}`}
                      className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      <UserAvatar
                        src={techAvatarUrl}
                        name={tech.name}
                        initials={tech.initials}
                        size="md"
                        tone="dark"
                        className="transition-transform group-active:scale-95"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-display text-[14.5px] font-extrabold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                            {tech.name}
                          </span>
                          {certBadge && (
                            <span
                              data-testid="tech-cert-badge"
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)]"
                            >
                              <span>{certBadge}</span>
                              <ChevronRight size={10} strokeWidth={2.2} />
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
                          {tech.specialty} · {tech.area}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectTech(tech)}
                      aria-label={`Select ${tech.name}`}
                      className="tm-tactile shrink-0 rounded-lg px-1.5 py-0.5 text-right focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      <div className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                        Rp 35,000
                      </div>
                      <div className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                        inspection
                      </div>
                    </button>
                  </div>

                  {/* Bottom Row: Tap anywhere to select technician */}
                  <button
                    type="button"
                    onClick={() => handleSelectTech(tech)}
                    className="tm-tactile mt-2.5 flex w-full items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-2.5 text-left focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
                      <span className="inline-flex items-center gap-1">
                        <Star
                          size={12}
                          strokeWidth={1.75}
                          className="fill-[#F59E0B] text-[#F59E0B]"
                        />
                        {displayRating.toFixed(1)} ({displayReviewCount})
                      </span>
                      <span className="text-[var(--text-secondary)]">·</span>
                      <span className="text-[var(--text-secondary)]">
                        {browseMode
                          ? `~${tech.distance_km.toFixed(1)} km area`
                          : `${tech.distance_km.toFixed(1)} km`}
                      </span>
                      <span className="text-[var(--text-secondary)]">·</span>
                      <span
                        className={
                          openCount > 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"
                        }
                      >
                        {openCount > 0
                          ? `${openCount} slot${openCount > 1 ? "s" : ""} open`
                          : "Full"}
                      </span>
                    </div>

                    <span
                      className={`inline-flex h-7 shrink-0 items-center justify-center rounded-lg px-2.5 text-[11.5px] font-bold transition-colors ${
                        isSelected
                          ? "bg-[var(--accent-primary)] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      }`}
                    >
                      {isSelected ? "Selected" : "Choose"}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Time Slot Picker & CTA */}
        {hasVisibleTechs && activeTech && (
          <div className="space-y-3.5">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center gap-2">
              <Clock size={15} strokeWidth={1.75} className="text-[var(--accent-primary)]" />
              <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                Pick a 2-Hour Arrival Slot
              </h2>
            </div>
            <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
              Live availability with a 30-min travel buffer for {activeTech.name}.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {activeTech.slots.map((slot) => {
                const unavailable = isSlotUnavailable(slot);
                const isSelected = pickedSlotObj?.id === slot.id && !unavailable;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={unavailable}
                    onClick={() => {
                      setPickedSlotId(slot.id);
                      setSelectedSlotId(slot.id);
                      setSelectedSlotLabel(slot.label);
                    }}
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center text-[12.5px] font-bold transition-colors ${
                      unavailable
                        ? "cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-subtle)]"
                        : isSelected
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                          : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span className={unavailable ? "line-through" : ""}>
                      {slot.label}
                    </span>
                    {unavailable && (
                      <span className="mt-0.5 text-[10px] font-semibold">
                        Unavailable
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[12px] text-[var(--text-secondary)]">
              {pickedSlotObj ? (
                <>
                  Selected:{" "}
                  <span className="font-bold text-[var(--text-primary)]">
                    {activeTech.name} · {pickedSlotObj.label}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-[var(--danger-fg)]">
                  All slots are unavailable for {activeTech.name}. Choose
                  another technician.
                </span>
              )}
            </div>
          </section>

          {isRebookMode && (
            <div className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3 text-left text-[12px] text-[var(--success-fg)]">
              <p className="font-bold">Rebook Mode · Zero Extra Fee</p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                Your Rp 35,000 inspection fee carries over automatically to the replacement technician you choose.
              </p>
            </div>
          )}

          {carryReportMode && inspectionReport.rootCause && (
            <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] p-3 text-left text-[12px]">
              <p className="font-bold text-[var(--text-primary)]">
                Diagnostic Handover Report Attached
              </p>
              <p className="mt-0.5 line-clamp-2 text-[var(--text-secondary)]">
                {inspectionReport.rootCause}
              </p>
            </div>
          )}

          {rebookError && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-left text-[12px] font-semibold text-[var(--danger-title)]">
              {rebookError}
            </div>
          )}

          {browseMode && hasVisibleTechs && (
            <div
              data-testid="browse-mode-banner"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-left text-[12px]"
            >
              <p className="font-display text-[13px] font-bold text-[var(--text-primary)]">
                Browsing nearby pros
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                Run a quick Scan &amp; Consult so {activeTech.name} gets a clear
                pre-visit brief and safety check before booking.
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={
              !hasVisibleTechs ||
              (!browseMode && !pickedSlotObj) ||
              rebooking ||
              isMutating
            }
            onClick={() => void handleContinue()}
            data-testid={
              browseMode ? "browse-mode-scan-cta" : "tech-continue-payment-cta"
            }
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-50"
          >
            {browseMode
              ? `Scan & Consult with ${activeTech.name}`
              : isRebookMode
                ? rebooking
                  ? "Transferring Booking..."
                  : "Confirm 1-Tap Rebook (Rp 0 Extra)"
                : "Continue to Payment"}
          </button>
          </div>
        )}
      </div>

      <TechnicianTrustSheet
        open={trustTech !== null}
        technician={trustTech}
        onSelect={
          trustTech
            ? () => {
                handleSelectTech(trustTech);
                setTrustTech(null);
              }
            : undefined
        }
        onClose={() => setTrustTech(null)}
      />
    </div>
  );
}

export default function TechniciansPage() {
  return (
    <Suspense
      fallback={
        <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8">
          <div className="h-9 w-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
        </div>
      }
    >
      <TechnicianPickerInner />
    </Suspense>
  );
}
