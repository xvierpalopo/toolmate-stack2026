"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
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
import { calculateQuoteTotals, validateQuoteItemInput } from "@/lib/quote";

export default function TechActiveJobPage() {
  const {
    activeBookingId,
    liveBooking,
    liveBookingsRole,
    userLocation,
    triageInput,
    triageResult,
    quoteItems,
    serverTotalQuote,
    serverRemainingAmount,
    sendQuote,
    markRepairComplete,
    bookingStage,
    completionPhotoUrl,
    refreshBookings,
  } = useDemoApp();

  const [items, setItems] = useState<QuoteLineItem[]>(() => quoteItems);
  const [newLabel, setNewLabel] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newSection, setNewSection] = useState<"parts" | "labor">("parts");
  const [sendingQuote, setSendingQuote] = useState(false);
  const [markingComplete, setMarkingComplete] = useState(false);
  const [proofUrl, setProofUrl] = useState(
    () => completionPhotoUrl || "/demo/ac-fixed.jpg"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState(false);

  const proofFileRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    void refreshBookings("technician");
  }, [refreshBookings]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const issuePhoto = triageInput.photoUrl || "/demo/ac-leaking.jpg";
  const { totalQuote: subtotal, inspectionCredit, remainingAmount: customerRemaining } =
    calculateQuoteTotals(items);
  const shortOrderId = activeBookingId
    ? `TM-${activeBookingId.slice(0, 6).toUpperCase()}`
    : "TM-PILOT";

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    const result = validateQuoteItemInput({
      label: newLabel,
      amount: newAmount,
      section: newSection,
    });
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setErrorMsg(null);
    setItems((prev) => [
      ...prev,
      {
        id: `q-${prev.length + 1}-${result.item.amount}`,
        section: result.item.section,
        label: result.item.label,
        amount: result.item.amount,
      },
    ]);
    setNewLabel("");
    setNewAmount("");
  }

  function handleRemoveItem(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  async function handleSendQuote() {
    if (items.length === 0 || sendingQuote) return;
    setSendingQuote(true);
    setErrorMsg(null);
    const res = await sendQuote(items);
    setSendingQuote(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to submit itemized quote.");
      return;
    }
    setSentNotice(true);
  }

  function handleProofPhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    blobUrlRef.current = nextUrl;
    setProofUrl(nextUrl);
  }

  async function handleMarkComplete() {
    if (markingComplete) return;
    setMarkingComplete(true);
    setErrorMsg(null);
    const res = await markRepairComplete(
      proofUrl.startsWith("blob:") ? "/demo/ac-fixed.jpg" : proofUrl
    );
    setMarkingComplete(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Unable to mark repair complete.");
    }
  }

  const techBooking = liveBookingsRole === "technician" ? liveBooking : null;
  const isAddressMasked = techBooking?.address_masked ?? false;
  const displayArea =
    techBooking?.masked_area?.trim() || userLocation.area || "Kukusan, Depok";
  const displayAddress = isAddressMasked
    ? `${displayArea} (Exact address locked until accepted)`
    : techBooking?.full_address?.trim() || userLocation.address;

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    isAddressMasked ? displayArea : displayAddress
  )}`;

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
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
          Active On-Site Job · #{shortOrderId}
        </span>
      </div>

      <h1 className="mt-3 text-left font-display text-[22px] font-extrabold text-[#302421]">
        Job Brief &amp; Repair Execution
      </h1>

      <div className="mt-3.5 grid grid-cols-1 gap-4">
        {/* Customer & Safety Brief */}
        <div className="space-y-3.5">
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[14px] font-bold text-white">
                  R
                </span>
                <div className="min-w-0">
                  <div className="truncate font-display text-[15px] font-extrabold text-[#302421]">
                    Rani (Homeowner)
                  </div>
                  <div className="flex items-center gap-1 text-[12px] text-[#6B625E]">
                    <MapPin size={12} strokeWidth={1.65} className="shrink-0 text-[#E63E32]" />
                    <span className="truncate">{displayArea}</span>
                  </div>
                </div>
              </div>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
              >
                <ExternalLink size={13} strokeWidth={1.75} />
                <span>Open Maps</span>
              </a>
            </div>

            <p className="mt-2.5 rounded-lg border border-[#E6E1DE] bg-[#F6F6F6] px-3 py-2 text-[12px] text-[#302421]">
              {displayAddress}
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
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E63E32] bg-[#FEECEB] p-3 text-[12px] font-semibold text-[#302421]">
                <AlertTriangle
                  size={15}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[#E63E32]"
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
            <span>Open Diagnostic Handover Report</span>
          </Link>
        </div>

        {/* Quote Builder OR Completion Proof */}
        <div className="space-y-3.5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEF2F2] p-3 text-left text-[12px] font-semibold text-[#991B1B]">
              <AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {bookingStage === "in_progress" ? (
            <section className="space-y-3.5 rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-extrabold text-[#302421]">
                  Complete Repair &amp; Upload Proof
                </h2>
                <span className="rounded-md border border-[#15803D] bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                  Quote Approved
                </span>
              </div>
              <p className="text-[12px] text-[#6B625E]">
                Attach a clean photo of the finished repair so Rani can confirm
                completion and release your full payout.
              </p>

              <div className="relative h-52 w-full overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#302421]">
                <img
                  src={proofUrl}
                  alt="Completed repair proof photo"
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#302421] px-2.5 text-[11px] font-bold text-white">
                  <CheckCircle2
                    size={13}
                    strokeWidth={1.75}
                    className="text-[#15803D]"
                  />
                  <span>Completion Proof Ready</span>
                </span>
              </div>

              <input
                ref={proofFileRef}
                type="file"
                accept="image/*"
                onChange={handleProofPhotoPick}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => proofFileRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E6E1DE] bg-white px-3 text-[12px] font-bold text-[#302421] hover:bg-[#FAF8F7]"
              >
                <Camera size={14} strokeWidth={1.75} />
                <span>Replace Proof Photo</span>
              </button>

              <button
                type="button"
                disabled={markingComplete}
                onClick={handleMarkComplete}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
              >
                {markingComplete
                  ? "Uploading Completion Proof..."
                  : "Mark Repair Complete"}
              </button>
            </section>
          ) : bookingStage === "completed" ? (
            <section className="space-y-3 rounded-xl border border-[#15803D] bg-[#F0FDF4] p-4 text-left">
              <div className="flex items-center gap-2 font-display text-[15px] font-extrabold text-[#15803D]">
                <CheckCircle2 size={18} strokeWidth={1.75} />
                <span>Completion Proof Uploaded</span>
              </div>
              <p className="text-[12.5px] text-[#302421]">
                Waiting for Rani to confirm repair completion and release your
                payout.
              </p>
            </section>
          ) : (
            <>
              <section className="rounded-xl border border-[#E6E1DE] bg-white p-4 text-left">
                <h2 className="font-display text-[15px] font-extrabold text-[#302421]">
                  Itemized Repair Quote
                </h2>
                <p className="mt-0.5 text-[12px] text-[#6B625E]">
                  Server recalculates totals and automatically deducts Rani&apos;s
                  Rp 35,000 paid inspection fee.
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
                  className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3"
                >
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Part or labor description"
                    className="h-9 rounded-xl border border-[#E6E1DE] bg-white px-3 text-[12.5px] text-[#302421] placeholder:text-[#9A908C] focus:border-[#E63E32] focus:outline-none"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="Amount (Rp)"
                    className="h-9 rounded-xl border border-[#E6E1DE] bg-white px-3 text-[12.5px] text-[#302421] placeholder:text-[#9A908C] focus:border-[#E63E32] focus:outline-none"
                  />
                  <div
                    role="radiogroup"
                    aria-label="Quote line item type"
                    className="grid grid-cols-2 gap-1 rounded-xl border border-[#E6E1DE] bg-white p-1"
                  >
                    {(["parts", "labor"] as const).map((sec) => {
                      const active = newSection === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setNewSection(sec)}
                          className={`flex h-8 items-center justify-center rounded-lg text-[12px] font-bold transition-colors ${
                            active
                              ? "bg-[#302421] text-white"
                              : "text-[#6B625E] hover:text-[#302421]"
                          }`}
                        >
                          {sec === "parts" ? "Parts" : "Labor"}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-[#302421] bg-[#302421] px-2.5 text-[12px] font-bold text-white"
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
                      {formatRupiah(serverTotalQuote ?? subtotal)}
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
                    <span>
                      {formatRupiah(serverRemainingAmount ?? customerRemaining)}
                    </span>
                  </div>
                </div>
              </section>

              {(sentNotice || bookingStage === "quote_sent") && (
                <div className="space-y-2.5 rounded-xl border border-[#15803D] bg-[#F0FDF4] p-3.5 text-left">
                  <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#15803D]">
                    <CheckCircle2 size={16} strokeWidth={1.75} />
                    <span>
                      Quote sent ({formatRupiah(serverTotalQuote ?? subtotal)} total ·{" "}
                      {formatRupiah(serverRemainingAmount ?? customerRemaining)}{" "}
                      remaining). Waiting for homeowner approval.
                    </span>
                  </div>
                </div>
              )}

              {bookingStage !== "quote_sent" && (
                <button
                  type="button"
                  disabled={items.length === 0 || sendingQuote}
                  onClick={handleSendQuote}
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  {sendingQuote ? "Sending Quote..." : "Send Itemized Quote"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
