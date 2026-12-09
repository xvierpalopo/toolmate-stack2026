"use client";

import React from "react";
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Star,
  Users,
  Wrench,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import {
  getTechnicianReviews,
  resolveTechnicianVerification,
} from "@/lib/technicianTrust";
import type { TechnicianDirectoryItem } from "@/lib/demoFallback";

interface TechnicianTrustSheetProps {
  open: boolean;
  technician: TechnicianDirectoryItem | null;
  onSelect?: () => void;
  onClose: () => void;
}

export function TechnicianTrustSheet({
  open,
  technician,
  onSelect,
  onClose,
}: TechnicianTrustSheetProps) {
  const trust = technician
    ? resolveTechnicianVerification(
        technician.id,
        technician.verification_tier,
        technician.verification_profile,
        technician.area,
        technician.jobs_count
      )
    : null;

  const profile = trust?.verification_profile ?? null;
  const reviews = technician
    ? getTechnicianReviews(technician.id, technician.trade_category)
    : [];

  return (
    <FloatingBottomSheet
      open={open && technician !== null}
      onClose={onClose}
      title={technician ? technician.name : "Technician Profile"}
      subtitle={
        technician ? `${technician.specialty} · ${technician.area}` : undefined
      }
      statusBadge="Verified Pro"
      ariaLabel="Technician profile, verification, and reviews"
      footer={
        onSelect && technician ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 font-display text-[13.5px] font-bold text-[#6B625E] hover:bg-[#FAF8F7]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onSelect}
              className="tm-tactile flex h-11 flex-[1.6] items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[13.5px] font-bold text-white"
            >
              Select {technician.name}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="tm-tactile flex h-11 w-full items-center justify-center rounded-xl bg-[#302421] px-4 text-center font-display text-[13.5px] font-bold text-white"
          >
            Done
          </button>
        )
      }
    >
      {profile && technician && (
        <div className="space-y-3 text-left">
          {/* Identity Verified */}
          <section className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
                  <ShieldCheck size={15} strokeWidth={1.9} />
                </span>
                <div>
                  <div className="text-[11px] font-bold text-[#6B625E]">
                    Identity Verified
                  </div>
                  <div className="font-display text-[13.5px] font-extrabold text-[#302421]">
                    {profile.tier1_identity.ktp_verified
                      ? "KTP & Selfie Checked"
                      : "Identity Pending"}
                  </div>
                </div>
              </div>
              {profile.tier1_identity.ktp_verified && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#15803D]/30 bg-[#F0FDF4] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                  <BadgeCheck size={11} strokeWidth={2} />
                  <span>Passed</span>
                </span>
              )}
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-2 text-[12px] text-[#302421]">
              <MapPin
                size={13}
                strokeWidth={1.75}
                className="shrink-0 text-[#E63E32]"
              />
              <span className="text-[#6B625E]">Local Domicile:</span>
              <span className="font-bold">
                {profile.tier1_identity.domicile_area}
              </span>
            </div>
          </section>

          {/* Skills & Tool-Kit */}
          <section className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                  <Wrench size={14} strokeWidth={1.9} />
                </span>
                <div>
                  <div className="text-[11px] font-bold text-[#6B625E]">
                    Skills &amp; Tool-Kit
                  </div>
                  <div className="font-display text-[13.5px] font-extrabold text-[#302421]">
                    Trade Screening &amp; Equipment
                  </div>
                </div>
              </div>
              <span className="rounded-md border border-[#15803D]/30 bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-extrabold text-[#15803D]">
                {profile.tier2_competency.trade_screening_score}/100
              </span>
            </div>

            {/* Trade Screening Bar */}
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B625E]">
                <span>Trade Screening Score</span>
                <span className="font-bold text-[#302421]">
                  {profile.tier2_competency.trade_screening_score}/100
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E6E1DE]">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, profile.tier2_competency.trade_screening_score)
                    )}%`,
                  }}
                  className="h-full rounded-full bg-[#15803D]"
                />
              </div>
            </div>

            {/* Tool-Kit Proof */}
            <div className="mt-3">
              <div className="text-[11px] font-bold text-[#6B625E]">
                Verified Tool-Kit
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {profile.tier2_competency.tool_kit_items.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6E1DE] bg-white px-2 py-1 text-[11px] font-semibold text-[#302421]"
                  >
                    <CheckCircle2
                      size={11}
                      strokeWidth={2}
                      className="shrink-0 text-[#15803D]"
                    />
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Local Vouching */}
            <div className="mt-3 rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-2 text-[11.5px] leading-snug text-[#302421]">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#6B625E]">
                <Users size={11} strokeWidth={1.85} />
                <span>Local Vouching</span>
              </div>
              <p className="mt-0.5 font-semibold">
                {profile.tier2_competency.local_vouch_source}
              </p>
            </div>

            {/* Optional BNSP / BLK Certificate Badge */}
            {profile.tier2_competency.bnsp_certified ? (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-2.5 py-2 text-[11.5px] font-bold text-[#15803D]">
                <Award size={14} strokeWidth={2} className="shrink-0" />
                <div className="min-w-0">
                  <div>BNSP Certified</div>
                  {profile.tier2_competency.certificate_label && (
                    <div className="text-[11px] font-medium text-[#302421]">
                      {profile.tier2_competency.certificate_label}
                    </div>
                  )}
                </div>
              </div>
            ) : profile.tier2_competency.certificate_label ? (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-2 text-[11.5px] font-semibold text-[#302421]">
                <Award
                  size={14}
                  strokeWidth={1.85}
                  className="shrink-0 text-[#15803D]"
                />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-[#6B625E]">
                    BLK Training Certificate
                  </div>
                  <div className="text-[11.5px] font-semibold text-[#302421]">
                    {profile.tier2_competency.certificate_label}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Track Record */}
          <section className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
                <Award size={14} strokeWidth={1.9} />
              </span>
              <div>
                <div className="text-[11px] font-bold text-[#6B625E]">
                  Track Record
                </div>
                <div className="font-display text-[13.5px] font-extrabold text-[#302421]">
                  Verified Jobs
                </div>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-[#E6E1DE] bg-white p-2.5 text-center">
                <div className="font-display text-[15px] font-extrabold text-[#302421]">
                  {profile.tier3_track_record.completed_jobs}
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[#6B625E]">
                  Jobs Done
                </div>
              </div>
              <div className="rounded-lg border border-[#E6E1DE] bg-white p-2.5 text-center">
                <div className="font-display text-[15px] font-extrabold text-[#15803D]">
                  {profile.tier3_track_record.dispute_free_rate}%
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[#6B625E]">
                  Dispute-Free
                </div>
              </div>
              <div className="rounded-lg border border-[#E6E1DE] bg-white p-2.5 text-center">
                <div className="font-display text-[15px] font-extrabold text-[#302421]">
                  {profile.tier3_track_record.avg_response_minutes}m
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-[#6B625E]">
                  Avg Reply
                </div>
              </div>
            </div>
          </section>

          {/* Customer Reviews */}
          <section className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-[#6B625E]">
                  Verified Homeowners
                </div>
                <div className="font-display text-[13.5px] font-extrabold text-[#302421]">
                  Customer Reviews
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E6E1DE] bg-white px-2 py-0.5 text-[11.5px] font-extrabold text-[#302421]">
                <Star
                  size={12}
                  strokeWidth={1.75}
                  className="fill-[#F59E0B] text-[#F59E0B]"
                />
                <span>{technician.rating.toFixed(1)}</span>
              </span>
            </div>

            <div className="mt-2.5 space-y-2">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-lg border border-[#E6E1DE] bg-white p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[12px] font-bold text-[#302421]">
                        {rev.reviewerName}
                      </span>
                      <span className="text-[11px] text-[#6B625E]">
                        {" "}
                        · {rev.area}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-medium text-[#6B625E]">
                      {rev.dateLabel}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={11}
                        strokeWidth={1.75}
                        className={
                          n <= rev.rating
                            ? "fill-[#F59E0B] text-[#F59E0B]"
                            : "text-[#E6E1DE]"
                        }
                      />
                    ))}
                  </div>

                  <p className="mt-1.5 text-[12px] leading-snug text-[#302421]">
                    &ldquo;{rev.comment}&rdquo;
                  </p>

                  {rev.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {rev.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[#F6F6F6] px-2 py-0.5 text-[10.5px] font-semibold text-[#6B625E]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </FloatingBottomSheet>
  );
}
