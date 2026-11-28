"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  Lock,
  ShieldCheck,
  Star,
} from "lucide-react";
import { DepokMap } from "@/components/DepokMap";
import {
  FALLBACK_TECHNICIANS,
  type TechnicianDirectoryItem,
} from "@/lib/demoFallback";
import { getInitials, useDemoApp } from "@/components/DemoAppProvider";
import type { TradeCategory } from "@/types/database";

const CATEGORY_LABEL: Record<TradeCategory, string> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

function orderTechniciansForCategory(
  list: TechnicianDirectoryItem[],
  cat: TradeCategory
): TechnicianDirectoryItem[] {
  const filtered = list.filter((t) => t.trade_category === cat);
  const pool = filtered.length > 0 ? filtered : FALLBACK_TECHNICIANS.filter((t) => t.trade_category === cat);
  return [...pool].sort((a, b) => {
    if (cat === "ac") {
      if (a.name === "Pak Budi") return -1;
      if (b.name === "Pak Budi") return 1;
    }
    return a.distance_km - b.distance_km;
  });
}

function TechniciansInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    triageResult,
    selectedTechId,
    selectedSlotLabel,
    selectTechnician,
    setSelectedSlotLabel,
    techSchedule,
    userLocation,
    technicianProfile,
  } = useDemoApp();

  const paramCat = searchParams.get("category");
  const initialCategory: TradeCategory =
    paramCat === "ac" || paramCat === "plumbing" || paramCat === "electrical"
      ? paramCat
      : triageResult.trade_category || "ac";

  const [category, setCategory] = useState<TradeCategory>(initialCategory);
  const [technicians, setTechnicians] = useState<TechnicianDirectoryItem[]>(() =>
    orderTechniciansForCategory(FALLBACK_TECHNICIANS, initialCategory)
  );
  const [loading, setLoading] = useState(false);

  function handleCategoryChange(nextCat: TradeCategory) {
    setLoading(true);
    setCategory(nextCat);
    const localMatch = orderTechniciansForCategory(FALLBACK_TECHNICIANS, nextCat);
    setTechnicians(localMatch);
    if (localMatch[0]) {
      selectTechnician(localMatch[0]);
    }
  }

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    fetch(`/api/technicians?category=${category}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch technicians");
        return res.json();
      })
      .then((data: { technicians?: TechnicianDirectoryItem[] }) => {
        if (!active) return;
        if (Array.isArray(data.technicians) && data.technicians.length > 0) {
          const ordered = orderTechniciansForCategory(data.technicians, category);
          setTechnicians(ordered);
          if (!ordered.some((t) => t.id === selectedTechId) && ordered[0]) {
            selectTechnician(ordered[0]);
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setTechnicians(orderTechniciansForCategory(FALLBACK_TECHNICIANS, category));
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [category, selectTechnician, selectedTechId]);

  const displayTechnicians = useMemo(
    () =>
      technicians.map((t) =>
        t.id === FALLBACK_TECHNICIANS[0].id
          ? {
              ...t,
              name: technicianProfile.fullName,
              initials: getInitials(technicianProfile.fullName),
              specialty: technicianProfile.specialty,
            }
          : t
      ),
    [technicians, technicianProfile]
  );

  const currentTech =
    displayTechnicians.find((t) => t.id === selectedTechId) ||
    displayTechnicians[0];

  // Sync primary AC tech's 2-hour slots live with My Schedule (Screen 13)
  const syncedSlots = useMemo(() => {
    if (!currentTech) return [];
    if (
      currentTech.id !== FALLBACK_TECHNICIANS[0].id &&
      currentTech.name !== "Pak Budi"
    )
      return currentTech.slots;

    return currentTech.slots.map((slot) => {
      if (slot.label === "09:00 – 11:00") {
        const blk = techSchedule.find((b) => b.id === "blk-09");
        return { ...slot, is_locked: blk ? blk.status === "blocked" : slot.is_locked };
      }
      if (slot.label === "13:00 – 15:00") {
        const blk = techSchedule.find((b) => b.id === "blk-13");
        return { ...slot, is_locked: blk ? blk.status !== "available" : slot.is_locked };
      }
      if (slot.label === "15:00 – 17:00") {
        const blk = techSchedule.find((b) => b.id === "blk-15");
        return { ...slot, is_locked: blk ? blk.status !== "available" : slot.is_locked };
      }
      return slot;
    });
  }, [currentTech, techSchedule]);

  const activeSlotLabel = useMemo(() => {
    const matching = syncedSlots.find((s) => s.label === selectedSlotLabel);
    if (matching && !matching.is_locked) return matching.label;
    const firstOpen = syncedSlots.find((s) => !s.is_locked);
    return firstOpen ? firstOpen.label : selectedSlotLabel;
  }, [syncedSlots, selectedSlotLabel]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-start gap-3">
        <Link
          href="/diagnosis"
          aria-label="Back to diagnosis"
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[24px]">
            Choose Technician
          </h1>
          <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="inline-flex h-[24px] shrink-0 items-center rounded-[10px] bg-[#FFD5CF] px-2.5 text-[11.5px] font-bold text-[#E63E32]">
              {CATEGORY_LABEL[category]} • {displayTechnicians.length} nearby
            </span>
            {(["ac", "plumbing", "electrical"] as const).map((cat) =>
              cat !== category ? (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className="inline-flex h-[24px] shrink-0 items-center rounded-[10px] border border-[#EFE3DE] bg-white px-2.5 text-[11px] font-medium text-[#7A6A65] hover:border-[#E63E32]"
                >
                  {CATEGORY_LABEL[cat]}
                </button>
              ) : null
            )}
          </div>
        </div>
      </header>

      {/* Responsive 2-column grid on desktop: Map left (7 cols), Sheet right (5 cols) */}
      <div className="mt-3.5 grid grid-cols-1 gap-4 @5xl:grid-cols-12">
        <div className="@5xl:col-span-7">
          <DepokMap
            technicians={displayTechnicians}
            selectedTechId={currentTech?.id || ""}
            onSelectTech={(tech) => selectTechnician(tech)}
            onRecenter={() => {
              if (displayTechnicians[0]) selectTechnician(displayTechnicians[0]);
            }}
            userAreaLabel={userLocation.area}
          />

          {/* Quick Tech Pills below map on desktop */}
          <div className="mt-3 hidden gap-2 @3xl:flex">
            {displayTechnicians.map((t) => {
              const active = t.id === currentTech?.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTechnician(t)}
                  className={`flex items-center gap-2 rounded-[14px] border px-3 py-2 text-left transition-colors ${
                    active
                      ? "border-[#E63E32] bg-[#FFF1EC]"
                      : "border-[#EFE3DE] bg-white hover:border-[#E63E32]"
                  }`}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#302421] text-[11px] font-bold text-white">
                    {t.initials}
                  </span>
                  <div className="text-[12px]">
                    <div className="font-bold text-[#302421]">{t.name}</div>
                    <div className="text-[11px] text-[#7A6A65]">
                      {t.rating} • {t.distance_km} km
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Technician Sheet */}
        <div className="flex flex-col @5xl:col-span-5">
          {currentTech && (
            <section className="rounded-[24px] border border-[#EFE3DE] bg-white p-4 shadow-card">
              <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-[#E5D6CF] @3xl:hidden" />

              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#E63E32] bg-[#302421] font-display text-[15px] font-bold text-white">
                  {currentTech.initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-[16px] font-bold text-[#302421]">
                      {currentTech.name}
                    </h2>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-[#16A34A] bg-[#F0FDF4] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
                      <CheckCircle2
                        size={10}
                        strokeWidth={1.65}
                        className="shrink-0"
                      />
                      KTP Verified
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-[12px] text-[#7A6A65]">
                    <Star
                      size={12}
                      strokeWidth={1.65}
                      className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span>
                      {currentTech.rating} ({currentTech.jobs_count} jobs) •{" "}
                      {currentTech.distance_km} km • {currentTech.specialty}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-[12px] bg-[#FFF8F5] px-3 py-2 text-[12px] font-semibold text-[#302421]">
                <ShieldCheck
                  size={14}
                  strokeWidth={1.65}
                  className="shrink-0 text-[#16A34A]"
                />
                <span>Inspection fee: Rp 35,000 • 30-min travel buffer</span>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <h3 className="font-display text-[13.5px] font-bold text-[#302421]">
                  Select 2-Hour Slot (Today, Nov 28)
                </h3>
                {loading && (
                  <span className="text-[11px] text-[#7A6A65]">Syncing...</span>
                )}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {syncedSlots.map((slot) => {
                  const isSelected = activeSlotLabel === slot.label;
                  if (slot.is_locked) {
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled
                        className="flex h-11 cursor-not-allowed items-center justify-center gap-1.5 rounded-[12px] bg-[#F3EEEB] text-[13px] font-semibold text-[#B5A8A3]"
                      >
                        <Lock
                          size={12}
                          strokeWidth={1.65}
                          className="shrink-0"
                        />
                        <span>{slot.label}</span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedSlotLabel(slot.label)}
                      className={`flex h-11 items-center justify-center gap-1.5 rounded-[12px] text-[13px] font-bold transition-colors ${
                        isSelected
                          ? "bg-[#E63E32] text-white shadow-cta"
                          : "border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
                      }`}
                    >
                      {isSelected && (
                        <Check
                          size={12}
                          strokeWidth={1.65}
                          className="shrink-0"
                        />
                      )}
                      <span>{slot.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <button
            type="button"
            onClick={() => {
              if (activeSlotLabel !== selectedSlotLabel) {
                setSelectedSlotLabel(activeSlotLabel);
              }
              router.push("/checkout");
            }}
            className="mt-3.5 mb-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
          >
            <ShieldCheck size={17} strokeWidth={1.75} className="shrink-0" />
            <span>Continue to Payment</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TechniciansPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center bg-[#FFF8F5] text-[13px] text-[#7A6A65]">
          Loading verified technicians...
        </div>
      }
    >
      <TechniciansInner />
    </Suspense>
  );
}
