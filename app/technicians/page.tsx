"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
import { HomeownerStepIndicator } from "@/components/HomeownerStepIndicator";
import { TechnicianTrustSheet } from "@/components/TechnicianTrustSheet";
import { ActiveBookingBanner } from "@/components/ActiveBookingBanner";
import { UserAvatar } from "@/components/UserAvatar";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  formatRupiahLocale,
  localizeExperience,
  localizeScheduleDay,
  localizeSpecialty,
} from "@/lib/demoLocalization";
import { isTechniciansBrowseMode } from "@/lib/bookingRoutes";
import { canUseOnlineConsult, ONLINE_CONSULT_FEE_IDR } from "@/lib/consultSafety";
import { resolveTechnicianAvatarUrl } from "@/lib/avatars";
import { SERVICE_RADIUS_KM } from "@/lib/geo";
import {
  deduplicateAvailabilitySlots,
  getNextWibDates,
  getWibDateKey,
  isRealAuthenticatedUser,
  type WibDateOption,
} from "@/lib/scheduleConfig";
import { DEFAULT_ORIGIN, haversineKm } from "@/lib/supabase";
import {
  DEFAULT_PILOT_TECH_RADIUS_KM,
  isWithinTechnicianRadius,
} from "@/lib/technicianLocation";
import { computeTechnicianReviewSummary } from "@/lib/technicianReviews";
import { resolveTechnicianExperienceYears } from "@/lib/technicianExperience";
import { getTechnicianCertificationBadge } from "@/lib/technicianTrust";
import {
  getFallbackTechniciansForCoords,
  type TechnicianDirectoryItem,
} from "@/lib/demoFallback";
import type { TradeCategory } from "@/types/database";

type ExtendedSlotItem = TechnicianDirectoryItem["slots"][number] & {
  date_key?: string;
  block_key?: string;
  is_passed?: boolean;
};

type ExtendedTechnicianItem = Omit<TechnicianDirectoryItem, "slots"> & {
  slots: ExtendedSlotItem[];
  available_dates?: string[];
  day_off_dates?: string[];
};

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
  const { locale, t, tr } = useLanguage();
  const queryCategory = searchParams.get("category") as TradeCategory | null;
  const queryPreferredTech = searchParams.get("preferredTech")?.trim() || null;
  const queryRequestId = searchParams.get("requestId")?.trim() || null;
  const isRebookMode = searchParams.get("rebook") === "1";
  const carryReportMode = searchParams.get("carryReport") === "1";
  const rawConsultCredit = Number(searchParams.get("consultCredit") || 0);

  const {
    authUser,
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
    Record<string, ExtendedTechnicianItem[]>
  >({});
  const [displayedCacheKey, setDisplayedCacheKey] = useState<string>("");
  const [settledRequestKey, setSettledRequestKey] = useState<string>("");
  const resolvedPreferredTech = queryPreferredTech || preferredTechId;
  const [pickedId, setPickedId] = useState<string>(
    resolvedPreferredTech || selectedTechId
  );
  const [pickedSlotId, setPickedSlotId] = useState<string>(selectedSlotId);
  const [dateOptions, setDateOptions] = useState<WibDateOption[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [serverRealMode, setServerRealMode] = useState<boolean | null>(null);
  const realMode = serverRealMode ?? isRealAuthenticatedUser(authUser);
  const [trustTech, setTrustTech] = useState<TechnicianDirectoryItem | null>(
    null
  );
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [serverCreditEligible, setServerCreditEligible] = useState<boolean | null>(
    null
  );
  const dateStripRef = useRef<HTMLDivElement | null>(null);
  const [dateStripScroll, setDateStripScroll] = useState<{
    canLeft: boolean;
    canRight: boolean;
  }>({ canLeft: false, canRight: false });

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

    const params = new URLSearchParams();
    params.set("days", "7");
    if (category !== "all") {
      params.set("category", category);
    }
    if (userLocation.coords) {
      params.set("lat", String(userLocation.coords.lat));
      params.set("lng", String(userLocation.coords.lng));
    }

    authFetch(`/api/technicians?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json().catch(() => null))
      .then(
        (
          json: {
            ok?: boolean;
            data?: ExtendedTechnicianItem[];
            technicians?: ExtendedTechnicianItem[];
            meta?: {
              real_mode?: boolean;
              dates?: WibDateOption[];
            };
          } | null
        ) => {
          if (!active) return;
          if (!json?.ok) {
            throw new Error("API error");
          }
          const rawList = Array.isArray(json.data)
            ? json.data
            : Array.isArray(json.technicians)
              ? json.technicians
              : [];

          if (typeof json.meta?.real_mode === "boolean") {
            setServerRealMode(json.meta.real_mode);
          }
          if (Array.isArray(json.meta?.dates) && json.meta.dates.length > 0) {
            setDateOptions(json.meta.dates);
          }

          const origin = userLocation.coords ?? DEFAULT_ORIGIN;
          const adjusted = rawList
            .map((tech) => {
              const override = techBaseOverrides[tech.id];
              const effectiveLocation = override?.coords ?? tech.location;
              const effectiveRadius =
                override?.serviceRadiusKm ??
                tech.service_radius_km ??
                DEFAULT_PILOT_TECH_RADIUS_KM;
              const effectiveArea = override?.areaLabel || tech.area;
              const effectiveDist =
                override?.coords && origin
                  ? Math.round(
                      haversineKm(
                        origin.lat,
                        origin.lng,
                        override.coords.lat,
                        override.coords.lng
                      ) * 100
                    ) / 100
                  : tech.distance_km;
              return {
                ...tech,
                area: effectiveArea,
                location: effectiveLocation,
                distance_km: effectiveDist,
                service_radius_km: effectiveRadius,
              };
            })
            .filter((t) => {
              const isWithinHub = t.distance_km <= SERVICE_RADIUS_KM;
              if (!isWithinHub) return true;
              return isWithinTechnicianRadius(t.distance_km, t.service_radius_km);
            });

          setCategoryCache((prev) => ({ ...prev, [cacheKey]: adjusted }));
          setDisplayedCacheKey(cacheKey);
          setFetchError(null);
        }
      )
      .catch(() => {
        if (!active) return;
        setDateOptions((prev) => (prev.length > 0 ? prev : getNextWibDates(7)));
        setCategoryCache((prev) => ({ ...prev, [cacheKey]: categoryFallback }));
        setDisplayedCacheKey(cacheKey);
        setFetchError(
          "Live availability could not refresh right now. Showing saved technician directory."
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
    authFetch,
    authUser,
    cacheKey,
    category,
    userLocation.coords,
    techBaseOverrides,
    reloadNonce,
    requestKey,
  ]);

  const filteredTechs = useMemo<ExtendedTechnicianItem[]>(() => {
    const normalizeTechSlots = (
      list: ExtendedTechnicianItem[]
    ): ExtendedTechnicianItem[] =>
      list.map((tech) => ({
        ...tech,
        slots: deduplicateAvailabilitySlots(tech.slots, {
          technicianIdFallback: tech.id,
        }),
      }));

    const cachedTarget = categoryCache[cacheKey];
    if (cachedTarget !== undefined) {
      return normalizeTechSlots(cachedTarget);
    }

    const cachedPrev =
      displayedCacheKey && displayedCacheKey.endsWith(`|${coordKey}`)
        ? categoryCache[displayedCacheKey]
        : undefined;
    if (cachedPrev !== undefined) {
      return normalizeTechSlots(cachedPrev);
    }

    const filterByCategory = (
      list: ExtendedTechnicianItem[],
      cat: CategoryFilter
    ) => (cat === "all" ? list : list.filter((t) => t.trade_category === cat));

    const fromLive = filterByCategory(liveTechnicians, category);
    if (fromLive.length > 0) {
      return normalizeTechSlots(fromLive);
    }

    const fromFallback = getFallbackTechniciansForCoords(
      userLocation.coords,
      category,
      techBaseOverrides
    );
    return normalizeTechSlots(fromFallback);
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

  const todayDateKey = dateOptions[0]?.dateKey || "";

  const isSlotPassed = (slot: ExtendedSlotItem) => Boolean(slot.is_passed);

  const isSlotUnavailable = (slot: ExtendedSlotItem) =>
    slot.is_locked ||
    Boolean(slot.has_active_booking) ||
    slot.is_available === false ||
    (realMode && isSlotPassed(slot));

  const getSlotDateKey = (slot: ExtendedSlotItem) =>
    slot.date_key || getWibDateKey(slot.slot_start);

  const getSlotsForDate = (
    tech: ExtendedTechnicianItem | null,
    dateKey: string
  ): ExtendedSlotItem[] => {
    if (!tech) return [];
    return tech.slots.filter((s) => {
      if (getSlotDateKey(s) !== dateKey) return false;
      if (realMode && isSlotPassed(s)) return false;
      return true;
    });
  };

  // Real Mode: if Today has no remaining slots, auto-select nearest upcoming date with open slots
  const autoAdvanceResult = useMemo(() => {
    if (!activeTech || !realMode || selectedDateKey !== null) {
      return {
        effectiveDateKey: selectedDateKey ?? todayDateKey,
        notice: null as string | null,
      };
    }
    const todayOpen = activeTech.slots.filter(
      (s) =>
        (s.date_key || getWibDateKey(s.slot_start)) === todayDateKey &&
        !Boolean(s.is_passed) &&
        !s.is_locked &&
        !s.has_active_booking &&
        s.is_available !== false
    );
    if (todayOpen.length === 0) {
      const nextDateOpt = dateOptions.slice(1).find((opt) =>
        activeTech.slots.some(
          (s) =>
            (s.date_key || getWibDateKey(s.slot_start)) === opt.dateKey &&
            !Boolean(s.is_passed) &&
            !s.is_locked &&
            !s.has_active_booking &&
            s.is_available !== false
        )
      );
      if (nextDateOpt) {
        const nextLabel = localizeScheduleDay(locale, nextDateOpt);
        return {
          effectiveDateKey: nextDateOpt.dateKey,
          notice:
            locale === "id"
              ? `Jadwal hari ini sudah lewat — menampilkan ${nextLabel}.`
              : `Today's time slots have passed — showing ${nextLabel}.`,
        };
      }
    }
    return { effectiveDateKey: todayDateKey, notice: null as string | null };
  }, [activeTech, dateOptions, locale, realMode, selectedDateKey, todayDateKey]);

  const effectiveDateKey = autoAdvanceResult.effectiveDateKey;
  const autoAdvancedNotice = autoAdvanceResult.notice;

  const activeDateOption =
    dateOptions.find((d) => d.dateKey === effectiveDateKey) || dateOptions[0];
  const isSelectedDateDayOff = Boolean(
    activeTech?.day_off_dates?.includes(
      activeDateOption?.dateKey || todayDateKey
    )
  );
  const rawSlotsForSelectedDate = getSlotsForDate(
    activeTech,
    activeDateOption?.dateKey || todayDateKey
  );
  const slotsForSelectedDate = isSelectedDateDayOff
    ? rawSlotsForSelectedDate.filter((s) => !isSlotUnavailable(s))
    : rawSlotsForSelectedDate;

  const pickedSlotObj = activeTech
    ? slotsForSelectedDate.find(
        (s) => s.id === pickedSlotId && !isSlotUnavailable(s)
      ) || slotsForSelectedDate.find((s) => !isSlotUnavailable(s))
    : undefined;

  const formatSelectedSlotWithDay = (slot: ExtendedSlotItem) => {
    const dk = getSlotDateKey(slot);
    const opt = dateOptions.find((d) => d.dateKey === dk);
    return opt ? `${localizeScheduleDay(locale, opt)} · ${slot.label}` : slot.label;
  };

  function handleSelectTech(tech: ExtendedTechnicianItem) {
    setPickedId(tech.id);
    selectTechnician(tech);
    const daySlots = getSlotsForDate(
      tech,
      activeDateOption?.dateKey || todayDateKey
    );
    const firstFree =
      daySlots.find((s) => !isSlotUnavailable(s)) ||
      tech.slots.find((s) => !isSlotUnavailable(s));
    if (firstFree) {
      const dk = getSlotDateKey(firstFree);
      if (dk !== selectedDateKey) {
        setSelectedDateKey(dk);
      }
      setPickedSlotId(firstFree.id);
      setSelectedSlotId(firstFree.id);
      setSelectedSlotLabel(formatSelectedSlotWithDay(firstFree));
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

  const syncDateStripScroll = useCallback(() => {
    const el = dateStripRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const nextCanLeft = el.scrollLeft > 2;
    const nextCanRight = maxScroll > 2 && el.scrollLeft < maxScroll - 2;
    setDateStripScroll((prev) =>
      prev.canLeft === nextCanLeft && prev.canRight === nextCanRight
        ? prev
        : { canLeft: nextCanLeft, canRight: nextCanRight }
    );
  }, []);

  const scrollDateStrip = useCallback((direction: -1 | 1) => {
    const el = dateStripRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 180, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const el = dateStripRef.current;
    if (!el) return;

    const rafId = window.requestAnimationFrame(() => {
      syncDateStripScroll();
    });

    const handleWheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const atStart = el.scrollLeft <= 0 && event.deltaY < 0;
      const atEnd =
        el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 &&
        event.deltaY > 0;
      if (atStart || atEnd) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY;
      syncDateStripScroll();
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("resize", syncDateStripScroll);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("wheel", handleWheel);
      window.removeEventListener("resize", syncDateStripScroll);
    };
  }, [activeTech?.id, browseMode, dateOptions.length, hasVisibleTechs, syncDateStripScroll]);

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
    setSelectedSlotLabel(formatSelectedSlotWithDay(pickedSlotObj));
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
    <div
      data-i18n-native="true"
      className="flex w-full min-w-0 flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8"
    >
      {/* Top Row (leaves right clearance for Demo pill) */}
      <div className="flex items-center justify-between gap-2 pr-[84px]">
        <Link
          href={
            isRebookMode
              ? "/bookings/fallback"
              : carryReportMode
                ? "/bookings/handover"
                : browseMode
                  ? "/home"
                  : "/diagnosis"
          }
          aria-label={browseMode ? tr("Back to home", "Kembali ke beranda") : t("common.back")}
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
              {tr("Live GPS", "GPS Aktif")}
            </span>
          )}
        </button>
      </div>

      {!browseMode && !isRebookMode && (
        <HomeownerStepIndicator currentStep={3} className="mt-3" />
      )}

      <div className="mt-3 w-full text-left">
        <h1 className="w-full font-display text-[22px] font-extrabold leading-tight text-[var(--text-primary)]">
          {t("technicians.title")}
        </h1>
        <p className="mt-1 text-xs leading-[18px] text-[var(--text-secondary)]">
          {tr(
            "Compare verified skills, ratings, and distance so you can pick the pro you trust.",
            "Bandingkan keahlian terverifikasi, rating, dan jarak agar Anda bebas memilih teknisi yang paling pas."
          )}
        </p>
      </div>

      <ActiveBookingBanner
        suppress={isRebookMode || carryReportMode}
        className="mt-2.5"
      />

      {hasConsultCredit && (
        <div className="mt-2.5 space-y-1 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-left text-[12px] font-semibold text-[var(--success-fg)]">
          <div>
            {tr(
              "Online Tech Consultant credit (-Rp 15,000) active · Pay Rp 20,000 for your Rp 35,000 on-site inspection.",
              "Potongan Konsultan Teknis Online (-Rp 15.000) aktif · Cukup bayar Rp 20.000 untuk biaya pengecekan Rp 35.000."
            )}
          </div>
          {preferredConsultantOutOfRadius && (
            <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
              {tr(
                "Your online specialist is outside your service area, so your -Rp 15,000 credit still applies to any nearby verified pro below.",
                "Konsultan online Anda berada di luar area layanan, namun potongan Rp 15.000 tetap berlaku untuk teknisi terdekat di bawah."
              )}
            </div>
          )}
        </div>
      )}

      {fetchError && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-left text-[12px] font-semibold text-[var(--warning-title)]">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} strokeWidth={1.75} className="shrink-0" />
            <span>
              {tr(
                "Live availability could not refresh right now. Showing saved technician directory.",
                "Ketersediaan langsung belum bisa dimuat. Menampilkan daftar teknisi tersimpan."
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#302421]/20 bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)]"
          >
            <RefreshCw size={12} strokeWidth={1.75} />
            <span>{tr("Retry", "Coba Lagi")}</span>
          </button>
        </div>
      )}

      {/* Category Pills (Airbnb Tactile Tabs) */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = category === opt.id;
          const optLabel =
            opt.id === "all"
              ? t("technicians.allPros")
              : opt.id === "ac"
                ? t("service.ac")
                : opt.id === "plumbing"
                  ? t("service.plumbing")
                  : t("service.electrical");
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
              {optLabel}
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Map & Technician Cards */}
        <div className="min-w-0 space-y-3">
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
                {tr("Showing nearest service hub", "Menampilkan pusat layanan terdekat")} · {nearestServiceHub.hubName}
              </p>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
              >
                {tr("Switch City", "Ganti Kota")}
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
                  {tr("No technicians cover this distance yet", "Belum ada teknisi yang menjangkau jarak ini")}
                </p>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  {tr(
                    "Try switching to another category or picking a nearby area in your service hub.",
                    "Coba pilih kategori lain atau ubah area terdekat di lokasi layanan."
                  )}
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
              const experienceYears = resolveTechnicianExperienceYears(
                tech.id,
                tech.verification_profile,
                tech.experience_years,
                tech.is_demo_account ??
                  (!tech.email ||
                    tech.email.toLowerCase().endsWith("@toolmate.demo"))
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
                          {idx === 0 && (
                            <span
                              data-testid="tech-recommended-badge"
                              className="inline-flex shrink-0 items-center rounded-md bg-[var(--accent-tint)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--accent-primary)]"
                            >
                              {tr("Recommended", "Rekomendasi")}
                            </span>
                          )}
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
                          {localizeSpecialty(locale, tech.specialty)} · {tech.area}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectTech(tech)}
                      aria-label={tr(`Select ${tech.name}`, `Pilih ${tech.name}`)}
                      className="tm-tactile shrink-0 rounded-lg px-1.5 py-0.5 text-right focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                    >
                      <div className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                        {formatRupiahLocale(locale, 35000)}
                      </div>
                      <div className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                        {tr("Inspection", "Biaya Pengecekan")}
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
                          ? tr(`~${tech.distance_km.toFixed(1)} km area`, `Area ~${tech.distance_km.toFixed(1)} km`)
                          : `${tech.distance_km.toFixed(1)} km`}
                      </span>
                      <span className="text-[var(--text-secondary)]">·</span>
                      <span className="text-[var(--text-secondary)]">
                        {locale === "id"
                          ? `Pengalaman ${localizeExperience("id", experienceYears)}`
                          : experienceYears}
                      </span>
                      <span className="text-[var(--text-secondary)]">·</span>
                      <span
                        className={
                          openCount > 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"
                        }
                      >
                        {openCount > 0
                          ? locale === "id"
                            ? `${openCount} jadwal terbuka`
                            : `${openCount} slot${openCount > 1 ? "s" : ""} open`
                          : tr("Full", "Penuh")}
                      </span>
                    </div>

                    <span
                      className={`inline-flex h-7 shrink-0 items-center justify-center rounded-lg px-2.5 text-[11.5px] font-bold transition-colors ${
                        isSelected
                          ? "bg-[var(--accent-primary)] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      }`}
                    >
                      {isSelected ? tr("Selected", "Dipilih") : tr("Choose", "Pilih")}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Time Slot Picker & CTA */}
        {hasVisibleTechs && activeTech && (
          <div className="min-w-0 space-y-3.5">
          {!browseMode && (
          <section className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Clock size={15} strokeWidth={1.75} className="shrink-0 text-[var(--accent-primary)]" />
                <h2 className="truncate font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                  {tr("Pick Arrival Schedule", "Pilih Jadwal Kedatangan")}
                </h2>
              </div>
              {(dateStripScroll.canLeft || dateStripScroll.canRight) && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => scrollDateStrip(-1)}
                    disabled={!dateStripScroll.canLeft}
                    aria-label={tr("Previous dates", "Tanggal sebelumnya")}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35"
                  >
                    <ChevronLeft size={14} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollDateStrip(1)}
                    disabled={!dateStripScroll.canRight}
                    aria-label={tr("More dates", "Tanggal berikutnya")}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35"
                  >
                    <ChevronRight size={14} strokeWidth={2} />
                  </button>
                </div>
              )}
            </div>
            <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
              {tr(
                `Live availability with a 30-min travel buffer for ${activeTech.name}.`,
                `Jadwal tersedia dengan jeda perjalanan 30 mnt untuk ${activeTech.name}.`
              )}
            </p>

            {/* 7-Day Date Strip */}
            <div
              ref={dateStripRef}
              onScroll={syncDateStripScroll}
              className="mt-3 flex min-w-0 max-w-full gap-1.5 overflow-x-auto pb-1 touch-pan-x scroll-smooth"
            >
              {dateOptions.map((opt) => {
                const isActiveDay = opt.dateKey === activeDateOption?.dateKey;
                const isOptDayOff = Boolean(
                  activeTech.day_off_dates?.includes(opt.dateKey)
                );
                const dayOpenCount = getSlotsForDate(
                  activeTech,
                  opt.dateKey
                ).filter((s) => !isSlotUnavailable(s)).length;
                return (
                  <button
                    key={opt.dateKey}
                    type="button"
                    data-testid={`tech-date-pill-${opt.dateKey}`}
                    onClick={() => {
                      setSelectedDateKey(opt.dateKey);
                      const firstOpen = getSlotsForDate(
                        activeTech,
                        opt.dateKey
                      ).find((s) => !isSlotUnavailable(s));
                      if (firstOpen) {
                        setPickedSlotId(firstOpen.id);
                        setSelectedSlotId(firstOpen.id);
                        setSelectedSlotLabel(
                          `${opt.label} · ${firstOpen.label}`
                        );
                      }
                    }}
                    className={`flex min-w-[74px] shrink-0 flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 text-center transition-colors ${
                      isActiveDay
                        ? "border-[var(--border-strong)] bg-[var(--bg-header)] text-white"
                        : dayOpenCount > 0
                          ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] opacity-60"
                    }`}
                  >
                    <span className="text-[11.5px] font-bold">
                      {localizeScheduleDay(locale, opt)}
                    </span>
                    <span
                      className={`text-[9.5px] font-semibold ${
                        isActiveDay
                          ? "text-white/80"
                          : dayOpenCount > 0
                            ? "text-[var(--success-fg)]"
                            : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {dayOpenCount > 0
                        ? locale === "id"
                          ? `${dayOpenCount} buka`
                          : `${dayOpenCount} open`
                        : isOptDayOff
                          ? tr("Day Off", "Libur")
                          : tr("Off", "Tutup")}
                    </span>
                  </button>
                );
              })}
            </div>

            {autoAdvancedNotice && (
              <p className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
                {autoAdvancedNotice}
              </p>
            )}

            {slotsForSelectedDate.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {slotsForSelectedDate.map((slot) => {
                const unavailable = isSlotUnavailable(slot);
                const isSelected = pickedSlotObj?.id === slot.id && !unavailable;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    data-testid={`tech-slot-btn-${slot.id}`}
                    disabled={unavailable}
                    onClick={() => {
                      setPickedSlotId(slot.id);
                      setSelectedSlotId(slot.id);
                      setSelectedSlotLabel(formatSelectedSlotWithDay(slot));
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
                        {tr("Unavailable", "Tidak tersedia")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            )}

            <div className="mt-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[12px] text-[var(--text-secondary)]">
              {pickedSlotObj ? (
                <>
                  {tr("Selected:", "Jadwal dipilih:")}{" "}
                  <span className="font-bold text-[var(--text-primary)]">
                    {activeTech.name} · {formatSelectedSlotWithDay(pickedSlotObj)}
                  </span>
                </>
              ) : isSelectedDateDayOff ? (
                <span
                  data-testid="tech-date-day-off-notice"
                  className="font-semibold text-[var(--danger-fg)]"
                >
                  {tr(
                    `${activeTech.name} has a Day Off on ${activeDateOption ? localizeScheduleDay(locale, activeDateOption) : "this day"}. Pick another date or technician.`,
                    `${activeTech.name} sedang Hari Libur pada ${activeDateOption ? localizeScheduleDay(locale, activeDateOption) : "hari ini"}. Pilih tanggal atau teknisi lain.`
                  )}
                </span>
              ) : (
                <span className="font-semibold text-[var(--danger-fg)]">
                  {tr(
                    `No open slots on ${activeDateOption ? localizeScheduleDay(locale, activeDateOption) : "this day"} for ${activeTech.name}. Pick another day or technician.`,
                    `Tidak ada jadwal kosong pada ${activeDateOption ? localizeScheduleDay(locale, activeDateOption) : "hari ini"} untuk ${activeTech.name}. Pilih hari atau teknisi lain.`
                  )}
                </span>
              )}
            </div>
          </section>
          )}

          {isRebookMode && (
            <div className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3 text-left text-[12px] text-[var(--success-fg)]">
              <p className="font-bold">{tr("Rebook Mode · Zero Extra Fee", "Mode Pindah Teknisi · Tanpa Biaya Tambahan")}</p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                {tr(
                  "Your Rp 35,000 inspection fee carries over automatically to the replacement technician you choose.",
                  "Biaya pengecekan Rp 35.000 Anda otomatis diteruskan ke teknisi pengganti yang dipilih."
                )}
              </p>
            </div>
          )}

          {carryReportMode && inspectionReport.rootCause && (
            <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] p-3 text-left text-[12px]">
              <p className="font-bold text-[var(--text-primary)]">
                {tr("Diagnostic Report Attached", "Laporan Diagnosa Terlampir")}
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
                {tr("Browsing nearby pros", "Melihat teknisi terdekat")}
              </p>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                {tr(
                  `Run a quick Scan & Consult so ${activeTech.name} gets a clear consultation report and safety check before booking.`,
                  `Foto masalah Anda dulu agar ${activeTech.name} menerima laporan konsultasi & cek keamanan sebelum pemesanan.`
                )}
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
              ? tr(`Scan & Consult with ${activeTech.name}`, `Foto Masalah untuk ${activeTech.name}`)
              : isRebookMode
                ? rebooking
                  ? tr("Transferring Booking...", "Memindahkan Pesanan...")
                  : tr("Confirm 1-Tap Rebook (Rp 0 Extra)", "Konfirmasi Pindah Teknisi (Rp 0)")
                : tr("Continue to Payment", "Lanjut ke Pembayaran")}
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
        <div data-i18n-native="true" className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8">
          <div className="h-9 w-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
        </div>
      }
    >
      <TechnicianPickerInner />
    </Suspense>
  );
}
