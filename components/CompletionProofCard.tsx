"use client";

import React from "react";
import { BadgeCheck, CheckCircle2, HelpCircle } from "lucide-react";
import { getCompletionProofMeta } from "@/lib/completionProof";
import type { TradeCategory } from "@/types/database";

interface CompletionProofCardProps {
  category: TradeCategory;
  completionPhotoUrl?: string | null;
  statusLabel: string;
  onOpenHelp: () => void;
}

export function CompletionProofCard({
  category,
  completionPhotoUrl,
  statusLabel,
  onOpenHelp,
}: CompletionProofCardProps) {
  const proof = getCompletionProofMeta(category, completionPhotoUrl);

  return (
    <section className="overflow-hidden rounded-xl border border-[#E6E1DE] bg-white">
      <div className="relative h-52 w-full bg-[#302421]">
        {proof.useIllustration ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#FAF8F7] px-6 text-center">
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
            <span className="rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#302421]">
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

        <div className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#302421] px-2.5 text-[11.5px] font-bold text-white">
          <CheckCircle2
            size={13}
            strokeWidth={1.85}
            className="shrink-0 text-[#15803D]"
          />
          <span>{statusLabel}</span>
        </div>

        <div className="absolute right-3 bottom-3 inline-flex h-7 items-center gap-1 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-2.5 text-[11px] font-bold text-[#15803D]">
          <BadgeCheck size={13} strokeWidth={1.75} />
          <span>{proof.badgeLabel}</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3 text-left">
        <div>
          <div className="text-[13px] font-bold text-[#302421]">
            {proof.title}
          </div>
          <div className="text-[11.5px] text-[#6B625E]">{proof.subtitle}</div>
        </div>
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-semibold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <HelpCircle size={14} strokeWidth={1.65} />
          <span>Need Help?</span>
        </button>
      </div>
    </section>
  );
}
