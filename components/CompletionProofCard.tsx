"use client";

import React from "react";
import { BadgeCheck, CheckCircle2, Clock, HelpCircle } from "lucide-react";
import { getCompletionProofMeta } from "@/lib/completionProof";
import type { TradeCategory } from "@/types/database";

interface CompletionProofCardProps {
  category: TradeCategory;
  completionPhotoUrl?: string | null;
  issuePhotoUrl?: string | null;
  isInProgress?: boolean;
  statusLabel: string;
  onOpenHelp: () => void;
}

export function CompletionProofCard({
  category,
  completionPhotoUrl,
  issuePhotoUrl,
  isInProgress = false,
  statusLabel,
  onOpenHelp,
}: CompletionProofCardProps) {
  const proof = getCompletionProofMeta(category, completionPhotoUrl);
  const resolvedIssuePhoto = issuePhotoUrl || "/demo/ac-leaking.jpg";

  return (
    <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
      <div className="relative h-52 w-full bg-[var(--bg-header)]">
        {isInProgress ? (
          <img
            src={resolvedIssuePhoto}
            alt="Original issue photo while repair is in progress"
            className="h-full w-full object-cover"
          />
        ) : proof.useIllustration ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--bg-subtle)] px-6 text-center">
            {category === "plumbing" ? (
              <img
                src="/assets/tools/pipe-wrench.png"
                alt={proof.alt}
                width={88}
                height={88}
                className="h-[88px] w-[88px] object-contain select-none"
              />
            ) : (
              <div className="flex items-center justify-center gap-3">
                <img
                  src="/assets/tools/pliers.png"
                  alt={proof.alt}
                  width={76}
                  height={76}
                  className="h-[76px] w-[76px] object-contain select-none"
                />
                <img
                  src="/assets/tools/screwdriver.png"
                  alt="Insulated electrical screwdriver"
                  width={64}
                  height={64}
                  className="h-[64px] w-[64px] object-contain select-none"
                />
              </div>
            )}
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-primary)]">
              {category === "plumbing"
                ? "Plumbing Inspection & Seal Check"
                : "Electrical Circuit & Load Check"}
            </span>
          </div>
        ) : (
          <img
            src={proof.photoUrl || "/demo/ac-fixed.jpg"}
            alt={proof.alt}
            className="h-full w-full object-cover"
          />
        )}

        <div className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--bg-header)] px-2.5 text-[11.5px] font-bold text-white">
          {isInProgress ? (
            <Clock
              size={13}
              strokeWidth={1.85}
              className="shrink-0 text-[var(--warning-fg)]"
            />
          ) : (
            <CheckCircle2
              size={13}
              strokeWidth={1.85}
              className="shrink-0 text-[var(--success-fg)]"
            />
          )}
          <span>
            {isInProgress
              ? "Original Issue Photo · Repair in progress"
              : statusLabel}
          </span>
        </div>

        <div
          className={`absolute right-3 bottom-3 inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold ${
            isInProgress
              ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
              : "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {isInProgress ? (
            <Clock size={13} strokeWidth={1.75} />
          ) : (
            <BadgeCheck size={13} strokeWidth={1.75} />
          )}
          <span>{isInProgress ? "In Progress" : proof.badgeLabel}</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3 text-left">
        <div>
          <div className="text-[13px] font-bold text-[var(--text-primary)]">
            {isInProgress
              ? "Original Issue Photo · Repair in progress"
              : proof.title}
          </div>
          <div className="text-[11.5px] text-[var(--text-secondary)]">
            {isInProgress
              ? "Completion photo will appear once your technician finishes the repair."
              : proof.subtitle}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <HelpCircle size={14} strokeWidth={1.65} />
          <span>Need Help?</span>
        </button>
      </div>
    </section>
  );
}
