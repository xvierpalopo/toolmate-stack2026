"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileText,
  LocateFixed,
  Lock,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

export type PrivacyEthicsTab = "privacy" | "terms";

interface PrivacyEthicsModalProps {
  open: boolean;
  defaultTab?: PrivacyEthicsTab;
  onClose: () => void;
  showAcceptAction?: boolean;
  onAccept?: () => void;
  consentAt?: string | null;
  liveGpsActive?: boolean;
  locationArea?: string;
}

const ETHICS_PILLARS = [
  {
    icon: Lock,
    title: "Location Privacy & Address Masking",
    body: "Exact street address stays hidden while browsing; technicians only receive your full address after accepting your booking. Live GPS is strictly opt-in and never tracked in the background.",
  },
  {
    icon: Camera,
    title: "Media Minimization & Retention",
    body: "Issue photos and inspection reports are used strictly for issue triage, safety warnings, and order dispute verification—accessible only to active order participants and never sold for advertising.",
  },
  {
    icon: Sparkles,
    title: "Safety-First AI Guardrail",
    body: "Handy provides preliminary diagnosis and safe stabilization alerts only (such as turning off the breaker) and never suggests hazardous DIY electrical or plumbing fixes.",
  },
  {
    icon: Wallet,
    title: "Transparent Payment & Escrow Compliance",
    body: "Payments are processed through licensed payment rails (QRIS / Virtual Account) with no internal e-wallet storage; funds are released only after verified handover reports or homeowner completion confirmation.",
  },
];

const TERMS_CLAUSES = [
  {
    title: "1. Flat Inspection Fee & Repair Credit",
    body: "Bookings lock a flat Rp 35,000 inspection fee in escrow. If you approve the technician's itemized repair quote, the full Rp 35,000 is deducted from your final repair balance.",
  },
  {
    title: "2. 15-Minute Confirmation SLA & 1-Tap Rebook",
    body: "If the assigned technician does not confirm within 15 minutes (or declines before arrival), your Rp 35,000 remains safe in escrow so you can rebook another nearby pro at zero extra cost.",
  },
  {
    title: "3. Quote Declines & Verified Handover",
    body: "If you decline an on-site quote after inspection, the technician must submit a photo-backed Verified Inspection Report before the Rp 35,000 inspection fee is settled.",
  },
  {
    title: "4. 48-Hour Completion Window & KTP Verification",
    body: "Repair balance is released upon your completion confirmation (or automatically 48 hours after completion proof if no issue is reported). All active pros complete KTP verification.",
  },
];

export function PrivacyEthicsModal(props: PrivacyEthicsModalProps) {
  if (!props.open) return null;
  return (
    <PrivacyEthicsModalInner
      key={props.defaultTab ?? "privacy"}
      {...props}
    />
  );
}

function PrivacyEthicsModalInner({
  defaultTab = "privacy",
  onClose,
  showAcceptAction = false,
  onAccept,
  consentAt,
  liveGpsActive,
  locationArea,
}: PrivacyEthicsModalProps) {
  const [tab, setTab] = useState<PrivacyEthicsTab>(defaultTab);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const formattedConsent = consentAt
    ? new Date(consentAt).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] flex w-full max-w-[430px] items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy, Data Ethics & Terms"
    >
      <button
        type="button"
        aria-label="Close privacy and terms modal"
        onClick={onClose}
        className="absolute inset-0 z-[65] cursor-default bg-[#302421]/50"
      />

      <div className="relative z-[70] flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t border-x border-[#E6E1DE] bg-white animate-sheet-up">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />

        {/* Sticky Header + 2-Tab Bar */}
        <div className="shrink-0 border-b border-[#EFECE9] px-5 pt-4 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
                  <ShieldCheck size={15} strokeWidth={1.75} />
                </span>
                <h2 className="font-display text-[17px] font-extrabold text-[#302421]">
                  Privacy &amp; Terms
                </h2>
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#6B625E]">
                How ToolMate protects your address, photos, and payments
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-1">
            <button
              type="button"
              onClick={() => setTab("privacy")}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
                tab === "privacy"
                  ? "border border-[#E6E1DE] bg-white text-[#302421]"
                  : "text-[#6B625E] hover:text-[#302421]"
              }`}
            >
              <ShieldCheck size={13} strokeWidth={1.75} className="text-[#15803D]" />
              <span>Privacy &amp; Data Ethics</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("terms")}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
                tab === "terms"
                  ? "border border-[#E6E1DE] bg-white text-[#302421]"
                  : "text-[#6B625E] hover:text-[#302421]"
              }`}
            >
              <FileText size={13} strokeWidth={1.75} className="text-[#E63E32]" />
              <span>Terms of Service</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4 text-left">
          {(formattedConsent !== null || typeof liveGpsActive === "boolean") && (
            <div className="rounded-xl border border-[#E6E1DE] bg-[#FAF8F7] p-3 text-[11.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#15803D]">
                  <CheckCircle2 size={13} strokeWidth={1.85} />
                  <span>
                    {formattedConsent
                      ? `Consent recorded · ${formattedConsent}`
                      : "Pending consent confirmation"}
                  </span>
                </span>
                {typeof liveGpsActive === "boolean" && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                      liveGpsActive
                        ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                        : "border-[#E6E1DE] bg-white text-[#302421]"
                    }`}
                  >
                    <LocateFixed size={11} strokeWidth={1.75} />
                    <span>{liveGpsActive ? "Live GPS Active" : "Manual Area"}</span>
                  </span>
                )}
              </div>
              {locationArea && (
                <div className="mt-1 text-[11px] text-[#6B625E]">
                  Active service area: {locationArea}
                </div>
              )}
            </div>
          )}

          {tab === "privacy"
            ? ETHICS_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5"
                  >
                    <div className="flex items-center gap-2 font-display text-[13px] font-extrabold text-[#302421]">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#E6E1DE] bg-white text-[#E63E32]">
                        <Icon size={13} strokeWidth={1.75} />
                      </span>
                      <span>{item.title}</span>
                    </div>
                    <p className="mt-1.5 text-[12px] leading-[1.45] text-[#6B625E]">
                      {item.body}
                    </p>
                  </div>
                );
              })
            : TERMS_CLAUSES.map((clause) => (
                <div
                  key={clause.title}
                  className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5"
                >
                  <div className="font-display text-[13px] font-extrabold text-[#302421]">
                    {clause.title}
                  </div>
                  <p className="mt-1 text-[12px] leading-[1.45] text-[#6B625E]">
                    {clause.body}
                  </p>
                </div>
              ))}
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 gap-2.5 border-t border-[#EFECE9] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {showAcceptAction ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="h-12 flex-1 rounded-xl border border-[#E6E1DE] bg-white font-display text-[13.5px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onAccept?.();
                  onClose();
                }}
                className="h-12 flex-[1.7] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                Accept &amp; Close
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="h-12 w-full rounded-xl bg-[#302421] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              I Understand
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
