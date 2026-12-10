"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Lock,
  MessageSquare,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import { ProChatSheet } from "@/components/ProChatSheet";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";
import { canUseOnlineConsult } from "@/lib/consultSafety";

const TRADE_LABELS: Record<string, string> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
  appliance: "Appliance",
  general: "General Repair",
};

export default function DiagnosisPage() {
  const router = useRouter();
  const { triageInput, triageResult, preferredTechId } = useDemoApp();
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultSessionId, setConsultSessionId] = useState("consult-session");
  const [diySolvedRating, setDiySolvedRating] = useState<number | null>(null);
  const consultGate = canUseOnlineConsult(triageResult);
  const isHazard = !consultGate.allowed;
  const decisionSource = triageResult.decision_source;
  const resolvedScore =
    typeof triageResult.hazard_score === "number"
      ? Math.max(0, Math.min(100, Math.round(triageResult.hazard_score)))
      : isHazard
        ? 75
        : 12;
  const hazardReasons = Array.isArray(triageResult.hazard_reasons)
    ? triageResult.hazard_reasons
        .filter(
          (reason) =>
            typeof reason === "string" &&
            reason.trim().length > 0 &&
            !reason.includes("chip:") &&
            !reason.includes("keyword:")
        )
        .slice(0, 3)
    : [];
  const thumbUrl = triageInput.photoUrl || "/demo/ac-leaking.jpg";
  const userNote = triageInput.description.trim();

  return (
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-28">
      {/* Top Row */}
      <div className="flex items-center gap-3">
        <Link
          href="/scan"
          aria-label="Back to issue scan"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[20px] font-extrabold text-[var(--text-primary)]">
          Safety &amp; Job Brief
        </h1>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3.5">
        {/* Safety Banner & Issue Summary */}
        <div className="space-y-3.5">
          {isHazard ? (
            <section className="rounded-2xl border border-[var(--accent-primary)] bg-[var(--accent-tint)] p-4 text-left">
              <div className="flex items-center gap-3.5">
                <HandyMascot
                  pose="panic"
                  size={76}
                  className="tm-handy-startle self-center shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2 py-0.5 text-[11px] font-extrabold text-white">
                      <AlertTriangle size={12} strokeWidth={2} />
                      <span>Safety Alert</span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#E63E32]/30 bg-[var(--bg-card)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--danger-fg)]">
                      <span>Safety Risk Score: {resolvedScore}/100</span>
                    </span>
                    {decisionSource === "deterministic_rule_override" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#302421]/20 bg-[var(--bg-card)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--text-primary)]">
                        <ShieldCheck
                          size={11}
                          strokeWidth={2}
                          className="shrink-0 text-[var(--accent-primary)]"
                        />
                        <span>Safety Rule Applied</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold leading-[1.45] text-[var(--text-primary)]">
                    {triageResult.safety_alert ||
                      "Potential safety hazard detected. Stay clear of the area and wait for a verified technician."}
                  </p>
                </div>
              </div>
              {hazardReasons.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 border-t border-[#E63E32]/15 pt-2.5 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                  {hazardReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]"
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-4 text-left">
              <div className="flex items-center gap-3.5">
                <HandyMascot
                  pose="happy"
                  size={76}
                  className="self-center shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center gap-1 rounded-md bg-[#15803D] px-2 py-0.5 text-[11px] font-extrabold text-white">
                      <CheckCircle2 size={12} strokeWidth={2} />
                      <span>Low Safety Risk</span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#15803D]/30 bg-[var(--bg-card)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--success-fg)]">
                      <span>Safety Risk Score: {resolvedScore}/100</span>
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-medium leading-[1.45] text-[var(--text-primary)]">
                    No immediate electrical or flood hazard detected. Ready to
                    schedule a verified technician.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Attached Job Brief */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="text-[10.5px] font-extrabold tracking-wider text-[var(--text-subtle)] uppercase">
              PRE-VISIT JOB BRIEF
            </div>

            <div className="mt-2.5 flex items-start gap-3.5">
              <div className="h-24 w-24 aspect-square shrink-0 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                <img
                  src={thumbUrl}
                  alt="Submitted issue photo"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
                  {TRADE_LABELS[triageResult.trade_category] || "Home Repair"}
                </span>
                <h2 className="mt-1 font-display text-[15.5px] font-extrabold text-[var(--text-primary)]">
                  {triageResult.issue_summary}
                </h2>
                <p className="mt-1 text-[12.5px] leading-[1.45] text-[var(--text-secondary)]">
                  {triageResult.job_brief}
                </p>
              </div>
            </div>

            {userNote && (
              <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[12px] leading-[1.4] text-[var(--text-primary)]">
                <span className="font-bold text-[var(--text-secondary)]">Your note: </span>
                <span>{userNote}</span>
              </div>
            )}

            {triageResult.symptom_checklist.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border-divider)] pt-3">
                {triageResult.symptom_checklist.map((sym) => (
                  <span
                    key={sym}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--text-primary)]"
                  >
                    <Check
                      size={12}
                      strokeWidth={2.2}
                      className="shrink-0 text-[var(--accent-primary)]"
                    />
                    <span>{sym}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--success-fg)]">
              <CheckCircle2 size={13} strokeWidth={1.85} className="shrink-0" />
              <span>Auto-attached to technician dispatch</span>
            </div>
          </section>
        </div>

        {/* Reference Price & Action CTA */}
        <div className="space-y-3.5">
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--text-secondary)]">
              <Wallet size={15} strokeWidth={1.65} className="text-[var(--accent-primary)]" />
              <span>Estimated Market Price Range</span>
            </div>
            <div className="mt-1.5 font-display text-[20px] font-extrabold text-[var(--text-primary)]">
              {formatRupiah(triageResult.estimated_price_min)} –{" "}
              {formatRupiah(triageResult.estimated_price_max)}
            </div>
            <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
              Based on verified pros near you. Actual parts &amp; labor are
              locked in an itemized quote before work begins.
            </p>

            <div className="mt-3.5 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <EscrowLockBadge size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                    <Lock size={13} strokeWidth={1.85} className="text-[var(--accent-primary)]" />
                    <span>On-site Inspection</span>
                  </span>
                  <span className="font-bold text-[var(--text-primary)]">Rp 35,000 flat</span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--success-fg)]">
                  <ShieldCheck size={13} strokeWidth={1.75} className="shrink-0" />
                  <span>Credited to your repair if approved</span>
                </div>
              </div>
            </div>
          </section>

          <Link
            href={
              preferredTechId
                ? `/technicians?category=${triageResult.trade_category}&preferredTech=${encodeURIComponent(preferredTechId)}`
                : `/technicians?category=${triageResult.trade_category}`
            }
            className="tm-tactile flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span>Book On-Site Inspection (Rp 35,000)</span>
            <ArrowRight size={16} strokeWidth={2} />
          </Link>

          {/* Secondary Option: Safety-Gated Online Pro Consult (Rp 15,000) */}
          {isHazard ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              data-testid="online-consult-locked"
              className="flex w-full cursor-not-allowed flex-col items-start gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-left opacity-75"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-display text-[13.5px] font-bold text-[var(--text-secondary)]">
                  <Lock size={14} strokeWidth={2} className="shrink-0" />
                  <span>Online Pro Consult (Rp 15,000)</span>
                </span>
                <span className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                  Locked
                </span>
              </div>
              <p className="text-[11.5px] leading-snug text-[var(--text-secondary)]">
                {consultGate.reason}
              </p>
            </button>
          ) : (
            <button
              type="button"
              data-testid="online-consult-open"
              onClick={() => {
                setConsultSessionId(`consult-${Date.now()}`);
                setConsultOpen(true);
              }}
              className="tm-tactile flex w-full flex-col items-start gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-3 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                  <MessageSquare
                    size={14}
                    strokeWidth={2}
                    className="shrink-0 text-[var(--accent-primary)]"
                  />
                  <span>Online Pro Consult (Rp 15,000)</span>
                </span>
                <span className="rounded-md bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--success-fg)]">
                  Low Risk
                </span>
              </div>
              <p className="text-[11.5px] leading-snug text-[var(--text-secondary)]">
                Chat with a Senior Pro for safe DIY steps. Credited (-Rp 15,000) if you still book on-site.
              </p>
              {diySolvedRating !== null && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
                  <CheckCircle2 size={12} strokeWidth={2} />
                  <span>DIY Complete · Rated {diySolvedRating}/5</span>
                </span>
              )}
            </button>
          )}

          <Link
            href="/scan"
            className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Edit Issue Details
          </Link>
        </div>
      </div>

      <ProChatSheet
        open={consultOpen}
        onClose={() => setConsultOpen(false)}
        mode="online_consult"
        sessionId={consultSessionId}
        peerName="Senior Pro On-Call"
        triageContext={triageResult}
        onConsultSolved={(r) => setDiySolvedRating(r)}
        onConsultEscalateToTech={() =>
          router.push(
            preferredTechId
              ? `/technicians?category=${triageResult.trade_category}&consultCredit=15000&preferredTech=${encodeURIComponent(preferredTechId)}`
              : `/technicians?category=${triageResult.trade_category}&consultCredit=15000`
          )
        }
      />
    </div>
  );
}
