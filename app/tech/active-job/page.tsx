"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  FileText,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import {
  formatRupiah,
  useDemoApp,
  type QuoteLineItem,
} from "@/components/DemoAppProvider";

export default function TechActiveJobPage() {
  const {
    userLocation,
    triageInput,
    triageResult,
    quoteItems,
    sendQuote,
    bookingStage,
  } = useDemoApp();

  const [items, setItems] = useState<QuoteLineItem[]>(() => quoteItems);
  const [newLabel, setNewLabel] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newSection, setNewSection] = useState<"parts" | "labor">("parts");
  const [sentNotice, setSentNotice] = useState(false);

  const issuePhoto = triageInput.photoUrl || "/demo/ac-leaking.jpg";
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const inspectionCredit = 35000;
  const customerRemaining = Math.max(0, subtotal - inspectionCredit);

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(newAmount.replace(/\D/g, ""));
    if (!newLabel.trim() || numeric <= 0) return;
    setItems((prev) => [
      ...prev,
      {
        id: `q-${prev.length + 1}-${numeric}`,
        section: newSection,
        label: newLabel.trim(),
        amount: numeric,
      },
    ]);
    setNewLabel("");
    setNewAmount("");
  }

  function handleRemoveItem(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  function handleSendQuote() {
    if (items.length === 0) return;
    sendQuote(items);
    setSentNotice(true);
  }

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    userLocation.address
  )}`;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#F6F6F6] px-5 pt-10 pb-8 @3xl:px-6 @3xl:pt-8">
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/tech/jobs"
          aria-label="Back to technician jobs"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <span className="inline-flex h-7 items-center rounded-lg border border-[#E6E1DE] bg-white px-2.5 text-[11.5px] font-bold text-[#302421]">
          Active On-Site Job · #TM-2026-084
        </span>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[#302421]">
        Job Brief &amp; Quote Builder
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Customer & Safety Brief */}
        <div className="space-y-3.5 @3xl:col-span-5">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[14px] font-bold text-white">
                  R
                </span>
                <div>
                  <div className="font-display text-[15px] font-extrabold text-[#302421]">
                    Rani (Homeowner)
                  </div>
                  <div className="flex items-center gap-1 text-[12px] text-[#6B625E]">
                    <MapPin size={12} strokeWidth={1.65} className="text-[#E63E32]" />
                    <span>{userLocation.area}</span>
                  </div>
                </div>
              </div>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[10px] border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
              >
                <ExternalLink size={13} strokeWidth={1.75} />
                <span>Open Maps</span>
              </a>
            </div>

            <p className="mt-2.5 rounded-lg border border-[#E6E1DE] bg-[#F6F6F6] px-3 py-2 text-[12px] text-[#302421]">
              {userLocation.address}
            </p>

            <div className="mt-3 flex items-start gap-3">
              <img
                src={issuePhoto}
                alt="Homeowner issue photo"
                className="h-16 w-16 shrink-0 rounded-lg border border-[#E6E1DE] object-cover"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[#302421]">
                  {triageResult.issue_summary}
                </div>
                <p className="mt-0.5 text-[12px] leading-[1.4] text-[#6B625E]">
                  {triageResult.job_brief}
                </p>
              </div>
            </div>

            {triageResult.safety_alert && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF3C7] p-3 text-[12px] font-semibold text-[#302421]">
                <AlertTriangle
                  size={15}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[#B91C1C]"
                />
                <span>{triageResult.safety_alert}</span>
              </div>
            )}
          </section>

          <Link
            href="/tech/inspection-report"
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6E1DE] bg-white px-4 text-center text-[12.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
          >
            <FileText size={14} strokeWidth={1.75} />
            <span>Open Verified Inspection Report</span>
          </Link>
        </div>

        {/* Right Column: Itemized Quote Builder */}
        <div className="space-y-3.5 @3xl:col-span-7">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <h2 className="font-display text-[15px] font-extrabold text-[#302421]">
              Itemized Repair Quote
            </h2>
            <p className="mt-0.5 text-[12px] text-[#6B625E]">
              Rp 35,000 paid inspection fee is automatically deducted for the
              homeowner.
            </p>

            {/* Current Items */}
            <div className="mt-3 divide-y divide-[#EFECE9] rounded-xl border border-[#E6E1DE]">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold text-[#302421]">
                      {item.label}
                    </div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B625E]">
                      {item.section}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-[13px] font-extrabold text-[#302421]">
                      {formatRupiah(item.amount)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${item.label}`}
                      onClick={() => handleRemoveItem(item.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E1DE] bg-white text-[#6B625E] hover:bg-[#FAF8F7] hover:text-[#B91C1C]"
                    >
                      <Trash2 size={14} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Line Item */}
            <form
              onSubmit={handleAddItem}
              className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Part or labor description"
                className="h-9 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none sm:col-span-5"
              />
              <input
                type="text"
                inputMode="numeric"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="Amount (Rp)"
                className="h-9 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none sm:col-span-3"
              />
              <select
                value={newSection}
                onChange={(e) =>
                  setNewSection(e.target.value as "parts" | "labor")
                }
                className="h-9 rounded-[10px] border border-[#E6E1DE] bg-white px-2 text-[12px] font-semibold text-[#302421] sm:col-span-2"
              >
                <option value="parts">Parts</option>
                <option value="labor">Labor</option>
              </select>
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center gap-1 rounded-[10px] border border-[#302421] bg-[#302421] px-2.5 text-[12px] font-bold text-white sm:col-span-2"
              >
                <Plus size={14} strokeWidth={1.75} />
                <span>Add</span>
              </button>
            </form>

            {/* Deduction Breakdown */}
            <div className="mt-4 space-y-1.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5 text-[12.5px]">
              <div className="flex items-center justify-between text-[#6B625E]">
                <span>Quote Subtotal</span>
                <span className="font-semibold text-[#302421]">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#15803D]">
                <span>Inspection Fee Deducted</span>
                <span className="font-bold">
                  - {formatRupiah(inspectionCredit)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#E6E1DE] pt-2 text-[14px] font-extrabold text-[#302421]">
                <span>Remaining Customer Balance</span>
                <span>{formatRupiah(customerRemaining)}</span>
              </div>
            </div>
          </section>

          {(sentNotice || bookingStage === "quote_sent") && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#15803D] bg-[#F0FDF4] p-3.5 text-left">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#15803D]">
                <CheckCircle2 size={16} strokeWidth={1.75} />
                <span>Itemized quote sent to Rani for approval.</span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleSendQuote}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
          >
            Send Itemized Quote
          </button>
        </div>
      </div>
    </div>
  );
}
