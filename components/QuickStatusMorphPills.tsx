"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, AlertTriangle, Clock, X } from "lucide-react";
import type { TradeCategory } from "@/types/database";

type StatusId = "smooth" | "minor" | "issue";

interface StatusOption {
  id: StatusId;
  label: string;
  accentBorder: string;
  accentBg: string;
  accentText: string;
  subOptions: { label: string; rating: number; tag: string; note: string }[];
}

function getStatusOptions(category: TradeCategory): StatusOption[] {
  const smoothFirst =
    category === "plumbing"
      ? {
          label: "Dry & steady flow",
          rating: 5,
          tag: "Clean work",
          note: "Pipe joint is completely dry and water flow is back to normal.",
        }
      : category === "electrical"
        ? {
            label: "Power stable & safe",
            rating: 5,
            tag: "Clean work",
            note: "Circuit is stable, breaker holds load, and wiring was tested safely.",
          }
        : {
            label: "Cold & leak-free",
            rating: 5,
            tag: "Clean work",
            note: "AC is cold and completely leak-free after the fix.",
          };

  const issueOptions =
    category === "plumbing"
      ? [
          {
            label: "Leak returned",
            rating: 2,
            tag: "Report",
            note: "Water drip returned at the pipe joint.",
          },
          {
            label: "Still draining slow",
            rating: 2,
            tag: "Report",
            note: "Drain is still backing up after repair.",
          },
        ]
      : category === "electrical"
        ? [
            {
              label: "Breaker still trips",
              rating: 2,
              tag: "Report",
              note: "MCB breaker tripped again after repair.",
            },
            {
              label: "Outlet not working",
              rating: 2,
              tag: "Report",
              note: "Wall outlet still has no power.",
            },
          ]
        : [
            {
              label: "Leak returned",
              rating: 2,
              tag: "Report",
              note: "Water drip returned shortly after repair.",
            },
            {
              label: "Still not cooling",
              rating: 2,
              tag: "Report",
              note: "Unit is still blowing warm air.",
            },
          ];

  return [
    {
      id: "issue",
      label: "Has Issue",
      accentBorder: "border-[var(--accent-primary)]",
      accentBg: "bg-[var(--accent-tint)]",
      accentText: "text-[var(--accent-primary)]",
      subOptions: issueOptions,
    },
    {
      id: "minor",
      label: "Minor Note",
      accentBorder: "border-[var(--warning-border)]",
      accentBg: "bg-[var(--warning-bg)]",
      accentText: "text-[var(--warning-fg)]",
      subOptions: [
        {
          label: "Arrived slightly late",
          rating: 4,
          tag: "Clear explanation",
          note: "Repair worked well, though arrival was slightly behind schedule.",
        },
        {
          label: "Extra wipe-down needed",
          rating: 4,
          tag: "Transparent price",
          note: "Issue is fixed, needed a quick extra wipe-down around the area.",
        },
      ],
    },
    {
      id: "smooth",
      label: "Smooth Fix",
      accentBorder: "border-[var(--success-border)]",
      accentBg: "bg-[var(--success-bg)]",
      accentText: "text-[var(--success-fg)]",
      subOptions: [
        smoothFirst,
        {
          label: "Fair upfront price",
          rating: 5,
          tag: "Transparent price",
          note: "Quote matched the final price with no surprises.",
        },
        {
          label: "Tidy cleanup",
          rating: 5,
          tag: "Clear explanation",
          note: "Technician kept the room clean and explained the repair clearly.",
        },
      ],
    },
  ];
}

function StatusIcon({ id }: { id: StatusId }) {
  if (id === "smooth") return <CheckCircle2 size={14} strokeWidth={2} />;
  if (id === "minor") return <Clock size={14} strokeWidth={2} />;
  return <AlertTriangle size={14} strokeWidth={2} />;
}

/**
 * Moods Faster Pills Morph Expand adapted to ToolMate Flat V3.
 * Uses FLIP (getBoundingClientRect + CSS transform) without animating raw width/height.
 */
export function QuickStatusMorphPills({
  category = "ac",
  selectedLabel = null,
  onSelectCheckIn,
  onApplyFeedback,
  onOpenReportIssue,
}: {
  category?: TradeCategory;
  selectedLabel?: string | null;
  onSelectCheckIn?: (label: string) => void;
  onApplyFeedback: (payload: {
    rating: number;
    tag: string;
    note: string;
    checkInLabel: string;
  }) => void;
  onOpenReportIssue: () => void;
}) {
  const [expandedId, setExpandedId] = useState<StatusId | null>(null);
  const [selectedId, setSelectedId] = useState<StatusId | null>(null);
  const [selectedSubIdx, setSelectedSubIdx] = useState(0);
  const [collapsing, setCollapsing] = useState(false);

  const pillRefs = useRef<Partial<Record<StatusId, HTMLButtonElement | null>>>(
    {}
  );
  const cardRef = useRef<HTMLDivElement | null>(null);
  const originRectRef = useRef<DOMRect | null>(null);

  const statusOptions = getStatusOptions(category);
  const activeOption =
    statusOptions.find((opt) => opt.id === expandedId) || null;

  useLayoutEffect(() => {
    if (!expandedId || !cardRef.current || !originRectRef.current) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const card = cardRef.current;
    const targetRect = card.getBoundingClientRect();
    const origin = originRectRef.current;

    const dx = origin.left - targetRect.left;
    const dy = origin.top - targetRect.top;
    const sx = Math.max(0.25, origin.width / Math.max(1, targetRect.width));
    const sy = Math.max(0.25, origin.height / Math.max(1, targetRect.height));

    card.style.transition = "none";
    card.style.transformOrigin = "top left";
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;

    const rafId = window.requestAnimationFrame(() => {
      if (!cardRef.current) return;
      cardRef.current.style.transition =
        "transform 380ms cubic-bezier(0.34, 1.32, 0.64, 1)";
      cardRef.current.style.transform = "translate3d(0, 0, 0) scale(1, 1)";
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [expandedId]);

  function handleExpand(id: StatusId) {
    const el = pillRefs.current[id];
    originRectRef.current = el ? el.getBoundingClientRect() : null;
    setSelectedId(id);
    const picked = statusOptions.find((o) => o.id === id);
    if (picked && onSelectCheckIn) {
      onSelectCheckIn(picked.label);
    }
    setSelectedSubIdx(0);
    setCollapsing(false);
    setExpandedId(id);
  }

  function handleCollapse() {
    if (!expandedId) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setExpandedId(null);
      return;
    }
    setCollapsing(true);
    window.setTimeout(() => {
      setExpandedId(null);
      setCollapsing(false);
    }, 220);
  }

  function handleSubmitSub() {
    if (!activeOption) return;
    const sub = activeOption.subOptions[selectedSubIdx] || activeOption.subOptions[0];
    if (activeOption.id === "issue") {
      handleCollapse();
      onOpenReportIssue();
      return;
    }
    onApplyFeedback({
      rating: sub.rating,
      tag: sub.tag,
      note: sub.note,
      checkInLabel: activeOption.label,
    });
    handleCollapse();
  }

  return (
    <div className="relative mt-3">
      <div className="text-[11.5px] font-bold text-[var(--text-secondary)]">
        Quick Check-in
      </div>

      {/* Row of Pills (3 balanced columns, left-to-right: Has Issue -> Minor Note -> Smooth Fix, neutral by default) */}
      <div
        data-testid="quick-checkin-pills"
        className="mt-2 grid grid-cols-3 gap-2"
      >
        {statusOptions.map((opt) => {
          const isLit =
            expandedId === opt.id ||
            selectedId === opt.id ||
            (selectedLabel !== null && selectedLabel === opt.label);
          const isOtherDimmed = expandedId !== null && expandedId !== opt.id;
          return (
            <button
              key={opt.id}
              ref={(el) => {
                pillRefs.current[opt.id] = el;
              }}
              type="button"
              aria-pressed={isLit}
              data-active={isLit ? "true" : "false"}
              onClick={() => handleExpand(opt.id)}
              className={`tm-tactile inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11.5px] font-bold whitespace-nowrap transition-all duration-200 ${
                isLit
                  ? `${opt.accentBorder} ${opt.accentBg} ${opt.accentText}`
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              } ${
                isOtherDimmed
                  ? "scale-[0.88] opacity-25"
                  : "scale-100 opacity-100"
              }`}
            >
              <StatusIcon id={opt.id} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Expanded FLIP Morph Card */}
      {activeOption && (
        <div className="relative mt-2.5 overflow-hidden rounded-2xl">
          <div
            ref={cardRef}
            onTransitionEnd={() => {
              if (cardRef.current) {
                cardRef.current.style.transition = "";
                cardRef.current.style.transform = "";
                cardRef.current.style.transformOrigin = "";
              }
            }}
            className={`relative rounded-2xl border bg-[var(--bg-card)] p-3.5 text-left transition-opacity duration-150 ${activeOption.accentBorder} ${
              collapsing ? "opacity-0" : "opacity-100"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-bold ${activeOption.accentBg} ${activeOption.accentText}`}
              >
                <StatusIcon id={activeOption.id} />
                <span>{activeOption.label}</span>
              </span>
              <button
                type="button"
                onClick={handleCollapse}
                aria-label="Close quick check-in"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {activeOption.subOptions.map((sub, idx) => {
                const picked = idx === selectedSubIdx;
                return (
                  <button
                    key={sub.label}
                    type="button"
                    onClick={() => setSelectedSubIdx(idx)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
                      picked
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSubmitSub}
              className="tm-tactile mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-header)] px-3 font-display text-[12.5px] font-bold text-white"
            >
              <span>
                {activeOption.id === "issue"
                  ? "Open Issue Report"
                  : "Apply to Review"}
              </span>
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
