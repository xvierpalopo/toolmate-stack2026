"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  ChevronLeft,
  Clock,
  MapPin,
  Star,
} from "lucide-react";
import { DepokMap } from "@/components/DepokMap";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  FALLBACK_TECHNICIANS,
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

  const {
    triageResult,
    userLocation,
    setLocationModalOpen,
    selectedTechId,
    selectedSlotLabel,
    selectTechnician,
    setSelectedSlotLabel,
  } = useDemoApp();

  const initialCategory: CategoryFilter =
    queryCategory && ["ac", "plumbing", "electrical"].includes(queryCategory)
      ? queryCategory
      : triageResult.trade_category || "ac";

  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [techList, setTechList] =
    useState<TechnicianDirectoryItem[]>(FALLBACK_TECHNICIANS);
  const [pickedId, setPickedId] = useState<string>(selectedTechId);
  const [pickedSlot, setPickedSlot] = useState<string>(selectedSlotLabel);

  useEffect(() => {
    let active = true;
    const url =
      category === "all"
        ? "/api/technicians"
        : `/api/technicians?category=${category}`;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { technicians?: TechnicianDirectoryItem[] } | null) => {
        if (!active || !data?.technicians?.length) return;
        setTechList(data.technicians);
      })
      .catch(() => {
        /* keep fallback directory silently */
      });
    return () => {
      active = false;
    };
  }, [category]);

  const filteredTechs = useMemo(() => {
    const base =
      category === "all"
        ? techList
        : techList.filter((t) => t.trade_category === category);
    return base.length > 0 ? base : FALLBACK_TECHNICIANS;
  }, [category, techList]);

  const activeTech =
    filteredTechs.find((t) => t.id === pickedId) || filteredTechs[0];

  const activeSlotValid = activeTech.slots.some(
    (s) => s.label === pickedSlot && !s.is_locked
  );
  const effectiveSlot = activeSlotValid
    ? pickedSlot
    : activeTech.slots.find((s) => !s.is_locked)?.label || "11:00 – 13:00";

  function handleSelectTech(tech: TechnicianDirectoryItem) {
    setPickedId(tech.id);
    selectTechnician(tech);
    const firstFree = tech.slots.find((s) => !s.is_locked);
    if (firstFree) {
      setPickedSlot(firstFree.label);
      setSelectedSlotLabel(firstFree.label);
    }
  }

  function handleContinue() {
    selectTechnician(activeTech);
    setSelectedSlotLabel(effectiveSlot);
    router.push("/checkout");
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-10 pb-8 @3xl:px-6 @3xl:pt-8">
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/diagnosis"
          aria-label="Back to diagnosis"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="inline-flex h-9 max-w-[75%] items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
        >
          <MapPin size={14} strokeWidth={1.65} className="shrink-0 text-[#E63E32]" />
          <span className="truncate">{userLocation.area}</span>
        </button>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[#302421]">
        Verified Technicians Nearby
      </h1>

      {/* Category Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = category === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategory(opt.id)}
              className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                active
                  ? "border-[#302421] bg-[#302421] text-white"
                  : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Map & Technician Cards */}
        <div className="space-y-3 @3xl:col-span-7">
          <DepokMap
            technicians={filteredTechs}
            selectedTechId={activeTech.id}
            onSelectTech={(tech) => handleSelectTech(tech)}
            userAreaLabel={userLocation.area}
          />

          <div className="space-y-2.5">
            {filteredTechs.map((tech) => {
              const isSelected = tech.id === activeTech.id;
              return (
                <button
                  key={tech.id}
                  type="button"
                  onClick={() => handleSelectTech(tech)}
                  className={`flex w-full items-center gap-3 rounded-xl border bg-white p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                    isSelected
                      ? "border-[#E63E32]"
                      : "border-[#E6E1DE] hover:bg-[#FAF8F7]"
                  }`}
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[14px] font-bold text-white">
                    {tech.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display text-[14.5px] font-extrabold text-[#302421]">
                        {tech.name}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#15803D] bg-[#F0FDF4] px-1.5 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                        <BadgeCheck size={11} strokeWidth={1.75} />
                        <span>KTP Verified</span>
                      </span>
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#6B625E]">
                      {tech.specialty} · {tech.area}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-[#302421]">
                      <span className="inline-flex items-center gap-1">
                        <Star
                          size={12}
                          strokeWidth={1.75}
                          className="fill-[#F59E0B] text-[#F59E0B]"
                        />
                        {tech.rating.toFixed(1)} ({tech.jobs_count} jobs)
                      </span>
                      <span className="text-[#6B625E]">·</span>
                      <span className="text-[#6B625E]">
                        {tech.distance_km.toFixed(1)} km away
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-display text-[13px] font-extrabold text-[#302421]">
                      Rp 35,000
                    </div>
                    <div className="text-[10.5px] font-medium text-[#6B625E]">
                      inspection
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Time Slot Picker & CTA */}
        <div className="space-y-3.5 @3xl:col-span-5">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-center gap-2">
              <Clock size={15} strokeWidth={1.75} className="text-[#E63E32]" />
              <h2 className="font-display text-[14.5px] font-extrabold text-[#302421]">
                Pick a 2-Hour Arrival Slot
              </h2>
            </div>
            <p className="mt-0.5 text-[12px] text-[#6B625E]">
              Includes a 30-min travel buffer for {activeTech.name}.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {activeTech.slots.map((slot) => {
                const isSelected = effectiveSlot === slot.label;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={slot.is_locked}
                    onClick={() => {
                      setPickedSlot(slot.label);
                      setSelectedSlotLabel(slot.label);
                    }}
                    className={`flex h-11 flex-col items-center justify-center rounded-xl border px-2 text-center text-[12.5px] font-bold transition-colors ${
                      slot.is_locked
                        ? "cursor-not-allowed border-[#E6E1DE] bg-[#F6F6F6] text-[#6B625E]/60 line-through"
                        : isSelected
                          ? "border-[#E63E32] bg-[#E63E32] text-white"
                          : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                    }`}
                  >
                    <span>{slot.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-[12px] text-[#6B625E]">
              Selected:{" "}
              <span className="font-bold text-[#302421]">
                {activeTech.name} · {effectiveSlot}
              </span>
            </div>
          </section>

          <button
            type="button"
            onClick={handleContinue}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Continue to Payment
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
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-10 pb-8">
          <div className="h-9 w-9 rounded-[10px] border border-[#E6E1DE] bg-white" />
        </div>
      }
    >
      <TechnicianPickerInner />
    </Suspense>
  );
}
