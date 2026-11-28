"use client";

import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Slash,
  X,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";

const DAYS = [
  { day: "Thu", num: "26", active: true },
  { day: "Fri", num: "27", active: true },
  { day: "Sat", num: "28", active: true },
  { day: "Sun", num: "29", active: false },
  { day: "Mon", num: "30", active: true },
];

export default function TechSchedulePage() {
  const { techSchedule, weeklyHours, toggleScheduleBlock, setWeeklyHours } =
    useDemoApp();
  const [selectedDay, setSelectedDay] = useState("28");
  const [editingHours, setEditingHours] = useState(false);
  const [hoursDraft, setHoursDraft] = useState(weeklyHours);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-tight text-[#302421]">
            My Schedule
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#7A6A65]">
            One-time setup: {weeklyHours}
          </p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421]">
          <Calendar size={18} strokeWidth={1.75} />
        </span>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Info + Date Strip + Weekly Default Hours */}
        <div className="space-y-3 @3xl:col-span-5">
          <section className="flex items-start gap-2.5 rounded-[14px] border border-[#EFE3DE] bg-white p-3.5 shadow-card">
            <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#FFD5CF] text-[#E63E32]">
              <Clock size={14} strokeWidth={1.65} className="shrink-0" />
            </span>
            <p className="text-[12px] leading-snug text-[#5B4A45]">
              Tap any 2-hour block to block/open instantly. Accepted orders
              auto-lock with a 30-min travel buffer.
            </p>
          </section>

          <div className="grid grid-cols-5 gap-2">
            {DAYS.map((d) => {
              const isSelected = selectedDay === d.num;
              return (
                <button
                  key={d.num}
                  type="button"
                  disabled={!d.active}
                  onClick={() => setSelectedDay(d.num)}
                  className={`flex h-[58px] flex-col items-center justify-center rounded-[16px] border transition-colors ${
                    isSelected
                      ? "border-[#E63E32] bg-[#E63E32] shadow-cta"
                      : "border-[#EFE3DE] bg-white"
                  } ${!d.active ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected
                        ? "text-[#FFD5CF]"
                        : d.active
                          ? "text-[#7A6A65]"
                          : "text-[#B5A8A3]"
                    }`}
                  >
                    {d.day}
                  </span>
                  <span
                    className={`font-display text-[16px] font-extrabold ${
                      isSelected
                        ? "text-white"
                        : d.active
                          ? "text-[#302421]"
                          : "text-[#B5A8A3]"
                    }`}
                  >
                    {d.num}
                  </span>
                </button>
              );
            })}
          </div>

          <section className="flex h-[64px] items-center gap-3 rounded-[18px] border border-[#EFE3DE] bg-white px-4 shadow-card">
            <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[11px] bg-[#FFF1EE] text-[#E63E32]">
              <Clock size={16} strokeWidth={1.75} className="shrink-0" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="font-display text-[13.5px] font-bold text-[#302421]">
                Weekly Default Hours
              </div>
              <div className="text-[11.5px] text-[#7A6A65]">{weeklyHours}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setHoursDraft(weeklyHours);
                setEditingHours(true);
              }}
              className="h-[34px] rounded-[11px] border border-[#302421] bg-white px-3 font-display text-[12px] font-bold text-[#302421]"
            >
              Edit
            </button>
          </section>
        </div>

        {/* Right Column: 2-Hour Blocks */}
        <section className="@3xl:col-span-7 @3xl:rounded-[20px] @3xl:border @3xl:border-[#EFE3DE] @3xl:bg-white @3xl:p-5 @3xl:shadow-card">
          <h2 className="font-display text-[15px] font-bold text-[#302421]">
            {selectedDay === "28"
              ? "Today • Sat, Nov 28"
              : `Selected • Nov ${selectedDay}`}
          </h2>

          <div className="mt-2.5 space-y-2">
            {techSchedule.map((block, idx) => (
              <React.Fragment key={block.id}>
                {idx === 2 && (
                  <div className="flex items-center gap-2 py-0.5">
                    <span className="h-px flex-1 bg-[#EFE3DE]" />
                    <span className="text-[11px] font-medium text-[#A8978F]">
                      13:00 – 13:30 · Travel time
                    </span>
                    <span className="h-px flex-1 bg-[#EFE3DE]" />
                  </div>
                )}

                {block.status === "blocked" && (
                  <div className="flex h-[61px] items-center justify-between rounded-[16px] border border-[#E5D6CF] bg-[#F3EEEB] px-3.5">
                    <div>
                      <div className="font-display text-[15px] font-bold text-[#7A6A65]">
                        {block.timeRange}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11.5px] text-[#7A6A65]">
                        <Slash size={11} strokeWidth={1.65} className="shrink-0" />
                        <span>
                          {block.bookingLabel || "Blocked (Offline Job)"}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleScheduleBlock(block.id)}
                      className="h-[34px] rounded-[11px] border border-[#302421] bg-white px-3 font-display text-[12px] font-bold text-[#302421]"
                    >
                      Unblock
                    </button>
                  </div>
                )}

                {block.status === "booked" && (
                  <div className="flex h-[62px] items-center justify-between rounded-[16px] border border-[#E63E32] bg-[#FFD5CF] px-3.5">
                    <div>
                      <div className="font-display text-[15px] font-bold text-[#302421]">
                        {block.timeRange}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11.5px] font-bold text-[#E63E32]">
                        <Lock size={11} strokeWidth={1.65} className="shrink-0" />
                        <span>{block.bookingLabel || "Booked • Rani (AC)"}</span>
                      </div>
                    </div>
                  </div>
                )}

                {block.status === "available" && (
                  <div className="flex h-[61px] items-center justify-between rounded-[16px] border border-[#16A34A] bg-[#F0FDF4] px-3.5">
                    <div>
                      <div className="font-display text-[15px] font-bold text-[#302421]">
                        {block.timeRange}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11.5px] font-semibold text-[#15803D]">
                        <CheckCircle2
                          size={11}
                          strokeWidth={1.65}
                          className="shrink-0"
                        />
                        <span>Available</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleScheduleBlock(block.id)}
                      className="h-[34px] rounded-[11px] border border-[#16A34A] bg-white px-3 font-display text-[12px] font-bold text-[#15803D]"
                    >
                      1-Tap Block
                    </button>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </section>
      </div>

      {editingHours && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#302421]/45 p-0 @3xl:items-center @3xl:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-[24px] bg-white p-5 shadow-card animate-sheet-up @3xl:rounded-[24px]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[16px] font-bold text-[#302421]">
                Edit Weekly Default Hours
              </h3>
              <button
                type="button"
                onClick={() => setEditingHours(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3ECE9]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>
            <input
              type="text"
              value={hoursDraft}
              onChange={(e) => setHoursDraft(e.target.value)}
              className="mt-3 h-11 w-full rounded-[12px] border border-[#EFE3DE] bg-[#FFF8F5] px-3 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (hoursDraft.trim()) setWeeklyHours(hoursDraft.trim());
                setEditingHours(false);
              }}
              className="mt-3 flex h-11 w-full items-center justify-center rounded-[14px] bg-[#E63E32] font-display text-[14px] font-bold text-white"
            >
              Save Hours
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
