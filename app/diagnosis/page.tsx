"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

const TRADE_LABELS: Record<string, string> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
  appliance: "Appliance",
  general: "General Repair",
};

export default function DiagnosisPage() {
  const { triageInput, triageResult } = useDemoApp();
  const isHazard =
    typeof triageResult.is_hazard === "boolean"
      ? triageResult.is_hazard
      : Boolean(triageResult.safety_alert);
  const decisionSource = triageResult.decision_source;
  const hazardScore =
    typeof triageResult.hazard_score === "number"
      ? triageResult.hazard_score
      : null;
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
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
      {/* Top Row */}
      <div className="flex items-center gap-3">
        <Link
          href="/scan"
          aria-label="Back to issue scan"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <h1 className="font-display text-[20px] font-extrabold text-[#302421]">
          Safety &amp; Job Brief
        </h1>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3.5">
        {/* Safety Banner & Issue Summary */}
        <div className="space-y-3.5">
          {isHazard ? (
            <section className="rounded-2xl border border-[#E63E32] bg-[#FEECEB] p-4 text-left">
              <div className="flex items-start gap-3.5">
                <HandyMascot pose="panic" size={68} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center gap-1 rounded-md bg-[#E63E32] px-2 py-0.5 text-[11px] font-extrabold text-white">
                      <AlertTriangle size={12} strokeWidth={2} />
                      <span>Safety Alert</span>
                    </div>
                    {decisionSource === "deterministic_rule_override" ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#302421]/20 bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#302421]">
                        <ShieldCheck
                          size={11}
                          strokeWidth={2}
                          className="shrink-0 text-[#E63E32]"
                        />
                        <span>Deterministic Safety Guard · Rule Override</span>
                      </span>
                    ) : (decisionSource === "ai_threshold" ||
                        decisionSource === "fallback_keyword") &&
                      hazardScore !== null ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#E63E32]/30 bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#B91C1C]">
                        <span>
                          Cost-Sensitive Safety Score: {hazardScore}/100
                        </span>
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold leading-[1.45] text-[#302421]">
                    {triageResult.safety_alert ||
                      "Potential safety hazard detected. Stay clear of the area and wait for a verified technician."}
                  </p>
                </div>
              </div>
              {decisionSource !== "deterministic_rule_override" &&
                hazardReasons.length > 0 && (
                  <ul className="mt-2.5 space-y-1 border-t border-[#E63E32]/15 pt-2.5 text-[11.5px] leading-snug text-[#5C4945]">
                    {hazardReasons.map((reason) => (
                      <li key={reason} className="flex items-start gap-1.5">
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E63E32]"
                        />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          ) : (
            <section className="rounded-2xl border border-[#15803D] bg-[#F0FDF4] p-4 text-left">
              <div className="flex items-center gap-3.5">
                <HandyMascot pose="happy" size={68} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 rounded-md bg-[#15803D] px-2 py-0.5 text-[11px] font-extrabold text-white">
                    <CheckCircle2 size={12} strokeWidth={2} />
                    <span>Safe to Inspect</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-medium leading-[1.45] text-[#302421]">
                    No immediate electrical or flood hazard detected. Ready to
                    schedule a verified technician.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Attached Job Brief */}
          <section className="rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="text-[10.5px] font-extrabold tracking-wider text-[#9A908C] uppercase">
              PRE-VISIT JOB BRIEF
            </div>

            <div className="mt-2.5 flex items-start gap-3">
              <img
                src={thumbUrl}
                alt="Submitted issue photo"
                className="h-20 w-20 shrink-0 rounded-xl border border-[#E6E1DE] object-cover"
              />
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2 py-0.5 text-[11px] font-bold text-[#302421]">
                  {TRADE_LABELS[triageResult.trade_category] || "Home Repair"}
                </span>
                <h2 className="mt-1 font-display text-[15.5px] font-extrabold text-[#302421]">
                  {triageResult.issue_summary}
                </h2>
                <p className="mt-1 text-[12.5px] leading-[1.45] text-[#6B625E]">
                  {triageResult.job_brief}
                </p>
              </div>
            </div>

            {userNote && (
              <div className="mt-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 py-2 text-[12px] leading-[1.4] text-[#302421]">
                <span className="font-bold text-[#6B625E]">Your note: </span>
                <span>{userNote}</span>
              </div>
            )}

            {triageResult.symptom_checklist.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#EFECE9] pt-3">
                {triageResult.symptom_checklist.map((sym) => (
                  <span
                    key={sym}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2.5 py-1 text-[11.5px] font-semibold text-[#302421]"
                  >
                    <Check
                      size={12}
                      strokeWidth={2.2}
                      className="shrink-0 text-[#E63E32]"
                    />
                    <span>{sym}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#15803D]">
              <CheckCircle2 size={13} strokeWidth={1.85} className="shrink-0" />
              <span>Auto-attached to technician dispatch</span>
            </div>
          </section>
        </div>

        {/* Reference Price & Action CTA */}
        <div className="space-y-3.5">
          <section className="rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#6B625E]">
              <Wallet size={15} strokeWidth={1.65} className="text-[#E63E32]" />
              <span>Estimated Market Price Range</span>
            </div>
            <div className="mt-1.5 font-display text-[20px] font-extrabold text-[#302421]">
              {formatRupiah(triageResult.estimated_price_min)} –{" "}
              {formatRupiah(triageResult.estimated_price_max)}
            </div>
            <p className="mt-1 text-[12px] text-[#6B625E]">
              Based on verified pros near you. Actual parts &amp; labor are
              locked in an itemized quote before work begins.
            </p>

            <div className="mt-3.5 flex items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3">
              <EscrowLockBadge size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#302421]">
                    <Lock size={13} strokeWidth={1.85} className="text-[#E63E32]" />
                    <span>On-site Inspection</span>
                  </span>
                  <span className="font-bold text-[#302421]">Rp 35,000 flat</span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#15803D]">
                  <ShieldCheck size={13} strokeWidth={1.75} className="shrink-0" />
                  <span>Credited to your repair if approved</span>
                </div>
              </div>
            </div>
          </section>

          <Link
            href={`/technicians?category=${triageResult.trade_category}`}
            className="tm-tactile flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span>Find Verified Technicians</span>
            <ArrowRight size={16} strokeWidth={2} />
          </Link>

          <Link
            href="/scan"
            className="flex h-11 w-full items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 text-center text-[13px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
          >
            Edit Issue Details
          </Link>
        </div>
      </div>
    </div>
  );
}
