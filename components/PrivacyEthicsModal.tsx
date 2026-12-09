"use client";

import React, { useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileText,
  LocateFixed,
  Lock,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";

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
    title: "Payment Protection",
    body: "Payments are processed through licensed payment rails (QRIS / Virtual Account) with no internal e-wallet storage; funds are released only after verified handover reports or homeowner completion confirmation.",
  },
];

const TERMS_CLAUSES = [
  {
    title: "1. Flat Inspection Fee & Repair Credit",
    body: "Bookings hold a flat Rp 35,000 inspection fee safely. If you approve the technician's itemized repair quote, the full Rp 35,000 is deducted from your final repair balance.",
  },
  {
    title: "2. 15-Minute Confirmation SLA & 1-Tap Rebook",
    body: "If the assigned technician does not confirm within 15 minutes (or declines before arrival), your Rp 35,000 remains held safely so you can rebook another nearby pro at zero extra cost.",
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
    <FloatingBottomSheet
      open
      onClose={onClose}
      title="Privacy & Terms"
      subtitle="How ToolMate protects your address, photos, and payments"
      ariaLabel="Privacy, Data Ethics & Terms"
      footer={
        showAcceptAction ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onAccept?.();
                onClose();
              }}
              className="h-12 flex-[1.7] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Accept &amp; Close
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="h-12 w-full rounded-xl bg-[var(--bg-header)] font-display text-[14px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            I Understand
          </button>
        )
      }
    >
      <div className="space-y-3 text-left">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
          <button
            type="button"
            onClick={() => setTab("privacy")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
              tab === "privacy"
                ? "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldCheck size={13} strokeWidth={1.75} className="text-[var(--success-fg)]" />
            <span>Privacy &amp; Data Ethics</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("terms")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
              tab === "terms"
                ? "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <FileText size={13} strokeWidth={1.75} className="text-[var(--accent-primary)]" />
            <span>Terms of Service</span>
          </button>
        </div>

        {(formattedConsent !== null || typeof liveGpsActive === "boolean") && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--success-fg)]">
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
                      ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                  }`}
                >
                  <LocateFixed size={11} strokeWidth={1.75} />
                  <span>{liveGpsActive ? "Live GPS Active" : "Manual Area"}</span>
                </span>
              )}
            </div>
            {locationArea && (
              <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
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
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div className="flex items-center gap-2 font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--accent-primary)]">
                      <Icon size={13} strokeWidth={1.75} />
                    </span>
                    <span>{item.title}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                    {item.body}
                  </p>
                </div>
              );
            })
          : TERMS_CLAUSES.map((clause) => (
              <div
                key={clause.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
              >
                <div className="font-display text-[13px] font-extrabold text-[var(--text-primary)]">
                  {clause.title}
                </div>
                <p className="mt-1 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                  {clause.body}
                </p>
              </div>
            ))}
      </div>
    </FloatingBottomSheet>
  );
}
