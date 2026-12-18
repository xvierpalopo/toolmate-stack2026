"use client";

import React from "react";
import { BadgeCheck, CheckCircle2, Clock, HelpCircle } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { getCompletionProofMeta } from "@/lib/completionProof";
import type { TradeCategory } from "@/types/database";

interface CompletionProofCardProps {
  category: TradeCategory;
  completionPhotoUrl?: string | null;
  issuePhotoUrl?: string | null;
  isInProgress?: boolean;
  proofState?: "completed" | "ready" | "in_progress" | "waiting";
  statusLabel: string;
  onOpenHelp: () => void;
}

export function CompletionProofCard({
  category,
  completionPhotoUrl,
  issuePhotoUrl,
  isInProgress = false,
  proofState,
  statusLabel,
  onOpenHelp,
}: CompletionProofCardProps) {
  const { locale, tr } = useLanguage();
  const resolvedState = proofState ?? (isInProgress ? "in_progress" : "ready");
  const isWaitingOrInProgress =
    resolvedState === "in_progress" || resolvedState === "waiting";
  const isDoneState =
    resolvedState === "completed" || resolvedState === "ready";
  const proof = getCompletionProofMeta(category, completionPhotoUrl, locale);
  const resolvedIssuePhoto = issuePhotoUrl || "/demo/ac-leaking.jpg";

  return (
    <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
      <div className="relative h-52 w-full bg-[var(--bg-header)]">
        {isWaitingOrInProgress ? (
          <img
            src={resolvedIssuePhoto}
            alt={tr("Original issue photo while waiting for completion proof", "Foto masalah awal sambil menunggu bukti perbaikan")}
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
                ? tr("Plumbing Inspection & Seal Check", "Pengecekan Pipa & Kerapatan")
                : tr("Electrical Circuit & Load Check", "Pengecekan Jalur & Beban Listrik")}
            </span>
          </div>
        ) : (
          <img
            src={proof.photoUrl || "/demo/ac-fixed.jpg"}
            alt={proof.alt}
            className="h-full w-full object-cover"
          />
        )}

        {resolvedState === "waiting" && (
          <div className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--bg-header)] px-2.5 text-[11.5px] font-bold text-white">
            <Clock
              size={13}
              strokeWidth={1.85}
              className="shrink-0 text-[var(--warning-fg)]"
            />
            <span>{statusLabel}</span>
          </div>
        )}

        {isDoneState && (
          <>
            <div className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--bg-header)] px-2.5 text-[11.5px] font-bold text-white">
              <CheckCircle2
                size={13}
                strokeWidth={1.85}
                className="shrink-0 text-[var(--success-fg)]"
              />
              <span>{statusLabel}</span>
            </div>

            <div className="absolute right-3 bottom-3 inline-flex h-7 items-center gap-1 rounded-lg border border-white/15 bg-[#302421]/90 px-2.5 text-[11px] font-bold text-[#6EE7B7] backdrop-blur-xs">
              <BadgeCheck size={13} strokeWidth={1.75} />
              <span>{proof.badgeLabel}</span>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3 text-left">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
            {isWaitingOrInProgress && (
              <Clock
                size={14}
                strokeWidth={1.85}
                className="shrink-0 text-[var(--warning-fg)]"
              />
            )}
            <span>
              {resolvedState === "in_progress"
                ? tr("Original Issue Photo · Repair in progress", "Foto Masalah Awal · Perbaikan berlangsung")
                : resolvedState === "waiting"
                  ? tr("Original Issue Photo · Waiting for proof", "Foto Masalah Awal · Menunggu bukti perbaikan")
                  : proof.title}
            </span>
          </div>
          <div className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
            {isWaitingOrInProgress
              ? tr(
                  "Completion photo will appear once your technician finishes the repair.",
                  "Foto bukti selesai akan muncul setelah teknisi menyelesaikan perbaikan."
                )
              : proof.subtitle}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <HelpCircle size={14} strokeWidth={1.65} />
          <span>{tr("Need Help?", "Butuh Bantuan?")}</span>
        </button>
      </div>
    </section>
  );
}
