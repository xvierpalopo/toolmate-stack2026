"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Info,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  formatRupiah,
  getInitials,
  useDemoApp,
  type QuoteLineItem,
} from "@/components/DemoAppProvider";

export default function TechActiveJobPage() {
  const router = useRouter();
  const {
    homeownerProfile,
    quoteItems,
    userLocation,
    sendQuote,
    setActiveRole,
  } = useDemoApp();
  const [items, setItems] = useState<QuoteLineItem[]>(quoteItems);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  const parts = items.filter((i) => i.section === "parts");
  const labor = items.filter((i) => i.section === "labor");
  const totalQuote = items.reduce(
    (sum, i) => sum + (Number.isFinite(i.amount) && i.amount > 0 ? i.amount : 0),
    0
  );
  const remaining = Math.max(0, totalQuote - 35000);

  function updateItem(id: string, patch: Partial<QuoteLineItem>) {
    if (validationError) setValidationError(null);
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      {
        id: `q-${prev.length + 1}-${Math.round(totalQuote)}`,
        section: "parts",
        label: "Freon R32 Top-Up",
        amount: 50000,
      },
    ]);
  }

  function removeItem(id: string) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleSend() {
    if (sending) return;
    const hasInvalid = items.some(
      (i) => !i.label.trim() || !Number.isFinite(i.amount) || i.amount <= 0
    );
    if (hasInvalid) {
      setValidationError(
        "Every quote item must have a valid name and an amount greater than Rp 0."
      );
      return;
    }

    setSending(true);
    setValidationError(null);
    sendQuote(items);
    setSentSuccess(true);
    setSending(false);
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-start gap-3">
        <Link
          href="/tech/jobs"
          aria-label="Back to jobs"
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <div>
          <h1 className="font-display text-[20px] font-extrabold leading-tight text-[#302421] @3xl:text-[24px]">
            Active Job #TM-2026-084
          </h1>
          <span className="mt-1 inline-flex items-center rounded-[11px] border border-[#2563EB] bg-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
            On-Site
          </span>
        </div>
      </header>

      <div className="mt-3.5 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Customer Info */}
        <div className="space-y-3 @3xl:col-span-5">
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFD5CF] font-display text-[15px] font-bold text-[#E63E32]">
                {getInitials(homeownerProfile.fullName)}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-display text-[14.5px] font-bold text-[#302421]">
                  {homeownerProfile.fullName}
                </div>
                <div className="text-[11.5px] leading-snug text-[#7A6A65]">
                  {userLocation.address}
                </div>
              </div>
              <a
                href="https://maps.google.com/?q=-6.3676,106.8326"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[34px] shrink-0 items-center gap-1 rounded-[12px] border border-[#E63E32] px-2.5 text-[11.5px] font-bold text-[#E63E32]"
              >
                <MapPin size={12} strokeWidth={1.65} className="shrink-0" />
                <span>Open Maps</span>
              </a>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-[#F0FDF4] px-2.5 py-2 text-[12px] font-bold text-[#15803D]">
              <ShieldCheck size={14} strokeWidth={1.65} className="shrink-0" />
              <span>Inspection Fee Rp 35,000 Paid</span>
            </div>
          </section>
        </div>

        {/* Right Column: Quote Builder */}
        <div className="space-y-3 @3xl:col-span-7">
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <h2 className="font-display text-[15px] font-bold text-[#302421]">
              Send Itemized Quote
            </h2>

            <p className="mt-2.5 text-[11.5px] font-semibold text-[#7A6A65]">
              Spare Parts Needed
            </p>
            <div className="mt-1.5 space-y-2">
              {parts.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => updateItem(item.id, { label: e.target.value })}
                    className="h-[42px] flex-1 min-w-0 rounded-[12px] border border-[#EFE3DE] bg-[#FFF8F5] px-3 text-[12.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={item.amount || ""}
                    onChange={(e) =>
                      updateItem(item.id, {
                        amount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="h-[42px] w-[104px] shrink-0 rounded-[12px] border border-[#E63E32] bg-white px-2.5 text-right font-display text-[12.5px] font-bold text-[#302421] focus:outline-none"
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => removeItem(item.id)}
                      className="text-[#7A6A65] hover:text-[#E63E32]"
                    >
                      <Trash2 size={14} strokeWidth={1.65} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <p className="mt-3 text-[11.5px] font-semibold text-[#7A6A65]">
              Service Labor Fee
            </p>
            <div className="mt-1.5 space-y-2">
              {labor.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => updateItem(item.id, { label: e.target.value })}
                    className="h-[42px] flex-1 min-w-0 rounded-[12px] border border-[#EFE3DE] bg-[#FFF8F5] px-3 text-[12.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={item.amount || ""}
                    onChange={(e) =>
                      updateItem(item.id, {
                        amount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="h-[42px] w-[104px] shrink-0 rounded-[12px] border border-[#EFE3DE] bg-white px-2.5 text-right font-display text-[12.5px] font-bold text-[#302421] focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addItem}
              className="mt-3 flex h-[38px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#E63E32] bg-white text-[12.5px] font-bold text-[#E63E32] hover:bg-[#FFF1EC]"
            >
              <Plus size={14} strokeWidth={1.65} className="shrink-0" />
              <span>Add another item</span>
            </button>

            <div className="mt-3 rounded-[12px] bg-[#FFF8F5] p-3">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="text-[#7A6A65]">Total Quote</span>
                <span className="font-display font-bold text-[#302421]">
                  {formatRupiah(totalQuote)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#302421]">
                  Customer Pays Remaining
                </span>
                <span className="font-display text-[18px] font-extrabold text-[#E63E32]">
                  {formatRupiah(remaining)}
                </span>
              </div>
            </div>

            {validationError && (
              <p className="mt-2 rounded-[10px] bg-[#FEE2E2] px-3 py-1.5 text-[12px] font-semibold text-[#991B1B]">
                {validationError}
              </p>
            )}

            <p className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-[#7A6A65]">
              <Info size={13} strokeWidth={1.65} className="shrink-0" />
              <span>Repair starts once homeowner approves the quote.</span>
            </p>
          </section>

          <button
            type="button"
            disabled={sending}
            onClick={handleSend}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            <Send size={16} strokeWidth={1.75} className="shrink-0" />
            <span>Send Itemized Quote to {homeownerProfile.fullName}</span>
          </button>

          {sentSuccess && (
            <div className="rounded-[14px] border border-[#16A34A] bg-[#F0FDF4] p-3 text-[12.5px] text-[#15803D]">
              Quote sent to {homeownerProfile.fullName}!{" "}
              <button
                type="button"
                onClick={() => {
                  setActiveRole("homeowner");
                  router.push("/bookings/quote");
                }}
                className="font-bold underline"
              >
                Preview {homeownerProfile.fullName}&apos;s Screen (08B) →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
