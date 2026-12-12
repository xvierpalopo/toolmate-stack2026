"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Send,
  ShieldAlert,
  Star,
  Wrench,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLiveSync } from "@/lib/useLiveSync";
import {
  HAZARD_FLAG_CATEGORY_OPTIONS,
  getHazardCategoryLabel,
  type HazardFlagCategory,
  type OnlineConsultRecord,
} from "@/lib/consultDefaults";
import type { TradeCategory } from "@/types/database";

interface OnlineConsultSheetProps {
  open: boolean;
  onClose: () => void;
  role: "homeowner" | "technician";
  requestId: string | null;
  tradeCategory: TradeCategory;
  issueSummary: string;
  technicianId?: string;
  technicianName?: string;
  onEscalateToOnSite?: (params: {
    requestId: string;
    preferredTechId?: string | null;
  }) => void;
  onDiyCompleted?: (rating: number) => void;
  onConsultUpdated?: (consult: OnlineConsultRecord) => void;
}

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function OnlineConsultSheet({
  open,
  onClose,
  role,
  requestId,
  tradeCategory,
  issueSummary,
  technicianId,
  technicianName,
  onEscalateToOnSite,
  onDiyCompleted,
  onConsultUpdated,
}: OnlineConsultSheetProps) {
  const {
    authFetch,
    homeownerProfile,
    technicianProfile,
    selectedTechId,
    selectedTechName,
    setOnlineConsultOpen,
  } = useDemoApp();

  const [consult, setConsult] = useState<OnlineConsultRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Exit 1: Technician Flag Safety Hazard form
  const [hazardFormOpen, setHazardFormOpen] = useState(false);
  const [hazardCategory, setHazardCategory] =
    useState<HazardFlagCategory>("live_electrical");
  const [stabilizationNote, setStabilizationNote] = useState(
    HAZARD_FLAG_CATEGORY_OPTIONS[0].defaultNote
  );
  const [flaggingHazard, setFlaggingHazard] = useState(false);

  // Exit 2: Homeowner Problem Solved (DIY) rating form
  const [diyFormOpen, setDiyFormOpen] = useState(false);
  const [diyRating, setDiyRating] = useState<number>(5);
  const [diyComment, setDiyComment] = useState("");
  const [savingDiy, setSavingDiy] = useState(false);

  // Exit 3: Homeowner Escalate to On-Site
  const [escalating, setEscalating] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  // Hide FloatingHandyFAB while OnlineConsultSheet is open
  useEffect(() => {
    setOnlineConsultOpen(open);
    return () => {
      setOnlineConsultOpen(false);
    };
  }, [open, setOnlineConsultOpen]);

  const fetchSession = useCallback(
    async (silent = false) => {
      if (!requestId) return;
      if (!silent) setLoading(true);
      try {
        const res = await authFetch(
          `/api/online-consult?requestId=${encodeURIComponent(requestId)}`,
          { cache: "no-store" }
        );
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          data?: { online_consult?: OnlineConsultRecord | null };
        } | null;
        if (res.ok && json?.ok && json.data?.online_consult) {
          setConsult(json.data.online_consult);
          onConsultUpdated?.(json.data.online_consult);
        }
      } catch {
        // Silent retry on next poll
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [authFetch, onConsultUpdated, requestId]
  );

  useEffect(() => {
    if (!open || !requestId) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setErrorMsg(null);
      setHazardFormOpen(false);
      setDiyFormOpen(false);
      void fetchSession(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, requestId, fetchSession]);

  // Silent 3500ms polling (pauses automatically when tab is hidden)
  useLiveSync({
    enabled: open && Boolean(requestId),
    intervalMs: 3500,
    onSync: async () => {
      await fetchSession(true);
    },
  });

  useEffect(() => {
    if (!open) return;
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [consult?.messages.length, open]);

  const status = consult?.status ?? "WAITING_TECH";
  const isReadOnly =
    status === "HAZARD_FLAGGED" ||
    status === "COMPLETED_DIY" ||
    status === "ESCALATED";

  const senderName =
    role === "technician"
      ? technicianName || selectedTechName || technicianProfile.fullName || "Specialist"
      : homeownerProfile.fullName || "Homeowner";

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !requestId || sending || isReadOnly) return;
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await authFetch("/api/online-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "message",
          request_id: requestId,
          sender_role: role,
          sender_name: senderName,
          technician_id: role === "technician" ? technicianId || selectedTechId : undefined,
          content: text,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { online_consult?: OnlineConsultRecord };
      } | null;
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Unable to send message right now.");
        return;
      }
      setDraft("");
      if (json.data?.online_consult) {
        setConsult(json.data.online_consult);
        onConsultUpdated?.(json.data.online_consult);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleFlagSafetyHazard(e: React.FormEvent) {
    e.preventDefault();
    if (!requestId || flaggingHazard) return;
    setFlaggingHazard(true);
    setErrorMsg(null);
    try {
      const res = await authFetch("/api/hazard-flag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "technician_consult",
          request_id: requestId,
          category: hazardCategory,
          stabilization_note: stabilizationNote.trim(),
          technician_id: technicianId || selectedTechId,
          technician_name: senderName,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { online_consult?: OnlineConsultRecord };
      } | null;
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Unable to submit safety hazard alert.");
        return;
      }
      setHazardFormOpen(false);
      if (json.data?.online_consult) {
        setConsult(json.data.online_consult);
        onConsultUpdated?.(json.data.online_consult);
      }
    } finally {
      setFlaggingHazard(false);
    }
  }

  async function handleCompleteDiy(e: React.FormEvent) {
    e.preventDefault();
    if (!requestId || savingDiy) return;
    setSavingDiy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch("/api/online-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_diy",
          request_id: requestId,
          rating: diyRating,
          comment: diyComment.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { online_consult?: OnlineConsultRecord };
      } | null;
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Unable to save your rating.");
        return;
      }
      setDiyFormOpen(false);
      if (json.data?.online_consult) {
        setConsult(json.data.online_consult);
        onConsultUpdated?.(json.data.online_consult);
      }
      onDiyCompleted?.(diyRating);
    } finally {
      setSavingDiy(false);
    }
  }

  async function handleEscalateToOnSite() {
    if (!requestId || escalating) return;
    setEscalating(true);
    setErrorMsg(null);
    try {
      const res = await authFetch("/api/online-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "escalate",
          request_id: requestId,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: {
          online_consult?: OnlineConsultRecord;
          preferred_technician_id?: string | null;
        };
      } | null;
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Unable to switch to on-site booking.");
        return;
      }
      if (json.data?.online_consult) {
        setConsult(json.data.online_consult);
        onConsultUpdated?.(json.data.online_consult);
      }
      onClose();
      onEscalateToOnSite?.({
        requestId,
        preferredTechId:
          json.data?.preferred_technician_id ?? consult?.technician_id ?? null,
      });
    } finally {
      setEscalating(false);
    }
  }

  const sheetTitle =
    role === "technician"
      ? "Online Tech Consultant"
      : consult?.technician_name
        ? `Consult · ${consult.technician_name}`
        : "Online Tech Consultant";

  return (
    <FloatingBottomSheet
      open={open}
      onClose={onClose}
      title={sheetTitle}
      ariaLabel={sheetTitle}
      footer={
        <div className="space-y-2.5">
          {/* Composer (active only when session is open) */}
          {!isReadOnly && (
            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={500}
                placeholder={
                  status === "WAITING_TECH" && role === "homeowner"
                    ? "Add a note while waiting for a specialist..."
                    : "Write a message..."
                }
                className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send message"
                className="tm-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white disabled:opacity-50"
              >
                <Send size={16} strokeWidth={2} />
              </button>
            </form>
          )}

          {/* Exit Doors */}
          {role === "homeowner" &&
            (status === "WAITING_TECH" ||
              status === "ACTIVE" ||
              status === "HAZARD_FLAGGED") && (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={escalating}
                  data-testid="consult-book-onsite-btn"
                  onClick={() => void handleEscalateToOnSite()}
                  className="tm-tactile flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-3.5 font-display text-[13px] font-bold text-white disabled:opacity-60"
                >
                  <Wrench size={14} strokeWidth={2} />
                  <span>
                    {escalating
                      ? "Applying credit..."
                      : "Book On-Site Tech (-Rp 15,000 Credit)"}
                  </span>
                </button>
                {status !== "HAZARD_FLAGGED" && !diyFormOpen && (
                  <button
                    type="button"
                    data-testid="consult-diy-solved-btn"
                    onClick={() => setDiyFormOpen(true)}
                    className="tm-tactile flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 text-[12.5px] font-bold text-[var(--success-fg)]"
                  >
                    <CheckCircle2 size={14} strokeWidth={2} />
                    <span>Problem Solved (DIY)</span>
                  </button>
                )}
              </div>
            )}

          {role === "technician" && status === "ACTIVE" && !hazardFormOpen && (
            <button
              type="button"
              data-testid="consult-flag-hazard-btn"
              onClick={() => setHazardFormOpen(true)}
              className="tm-tactile flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 text-[12.5px] font-bold text-[var(--danger-fg)]"
            >
              <ShieldAlert size={14} strokeWidth={2} />
              <span>Flag Safety Hazard</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-3 text-left">
        {/* Session Status Banner */}
        {status === "HAZARD_FLAGGED" && consult?.hazard_flag ? (
          <div
            data-testid="consult-hazard-banner"
            className="space-y-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5"
          >
            <div className="flex items-center gap-1.5 font-display text-[13.5px] font-extrabold text-[var(--danger-title)]">
              <AlertTriangle size={15} strokeWidth={2} className="shrink-0" />
              <span>
                Safety Hazard Flagged ·{" "}
                {getHazardCategoryLabel(consult.hazard_flag.category)}
              </span>
            </div>
            <p className="text-[12.5px] font-semibold leading-snug text-[var(--text-primary)]">
              {consult.hazard_flag.stabilization_note}
            </p>
            <p className="text-[11.5px] text-[var(--text-secondary)]">
              This chat is locked for your safety. Your Rp 15,000 credit stays
              active for an On-Site Verified Pro.
            </p>
          </div>
        ) : status === "WAITING_TECH" ? (
          <div
            data-testid="consult-waiting-banner"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3"
          >
            <Clock
              size={15}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-[var(--warning-fg)]"
            />
            <div className="min-w-0 text-[12px]">
              <div className="font-bold text-[var(--warning-title)]">
                Waiting for a verified specialist to join…
              </div>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                Your scan for {issueSummary} ({tradeCategory.toUpperCase()}) is
                live in our specialist queue. This is a 100% human consultation.
              </p>
            </div>
          </div>
        ) : status === "ACTIVE" ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-[12px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--success-fg)]">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              <span>
                {role === "homeowner"
                  ? `Connected with ${consult?.technician_name || "Verified Specialist"}`
                  : "Live consultation active"}
              </span>
            </span>
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Live human chat
            </span>
          </div>
        ) : status === "COMPLETED_DIY" ? (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3 text-[12px] font-semibold text-[var(--success-fg)]">
            <CheckCircle2 size={15} strokeWidth={2} className="shrink-0" />
            <span>
              Marked resolved via DIY
              {consult?.diy_rating ? ` · Rated ${consult.diy_rating.rating}/5` : ""}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[12px] font-semibold text-[var(--text-secondary)]">
            <Lock size={14} strokeWidth={2} className="shrink-0" />
            <span>
              Switched to On-Site Verified Pro (-Rp 15,000 credit ready).
            </span>
          </div>
        )}

        {/* Technician Flag Safety Hazard inline form */}
        {hazardFormOpen && role === "technician" && (
          <form
            onSubmit={handleFlagSafetyHazard}
            className="space-y-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5"
          >
            <div className="font-display text-[13.5px] font-extrabold text-[var(--danger-title)]">
              Flag Safety Hazard
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {HAZARD_FLAG_CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setHazardCategory(opt.value);
                    setStabilizationNote(opt.defaultNote);
                  }}
                  className={`rounded-lg border px-3 py-2 text-left text-[12px] font-bold transition-colors ${
                    hazardCategory === opt.value
                      ? "border-[var(--accent-primary)] bg-[var(--bg-card)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={stabilizationNote}
              onChange={(e) => setStabilizationNote(e.target.value)}
              placeholder="Write clear stabilization instructions for the homeowner..."
              className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setHazardFormOpen(false)}
                className="flex h-9 flex-1 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[12px] font-bold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={flaggingHazard || stabilizationNote.trim().length < 5}
                className="flex h-9 flex-[1.5] items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[12px] font-bold text-white disabled:opacity-60"
              >
                {flaggingHazard ? "Locking..." : "Confirm Safety Hazard"}
              </button>
            </div>
          </form>
        )}

        {/* Homeowner Problem Solved (DIY) inline rating form */}
        {diyFormOpen && role === "homeowner" && (
          <form
            onSubmit={handleCompleteDiy}
            className="space-y-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5"
          >
            <div className="font-display text-[13.5px] font-extrabold text-[var(--success-fg)]">
              Rate Your Online Specialist
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setDiyRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-1"
                >
                  <Star
                    size={22}
                    strokeWidth={1.75}
                    className={
                      star <= diyRating
                        ? "fill-[#F59E0B] text-[#F59E0B]"
                        : "text-[var(--text-subtle)]"
                    }
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={diyComment}
              onChange={(e) => setDiyComment(e.target.value)}
              placeholder="Optional note on how the guidance helped..."
              className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDiyFormOpen(false)}
                className="flex h-9 flex-1 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[12px] font-bold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingDiy}
                className="flex h-9 flex-[1.5] items-center justify-center rounded-lg bg-[#15803D] text-[12px] font-bold text-white disabled:opacity-60"
              >
                {savingDiy ? "Saving..." : "Save Rating & Finish"}
              </button>
            </div>
          </form>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--danger-title)]">
            {errorMsg}
          </div>
        )}

        {/* Message Thread (100% Human <-> Human + system status updates) */}
        <div className="max-h-[260px] space-y-2 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          {loading && !consult ? (
            <p className="py-6 text-center text-[12px] text-[var(--text-secondary)]">
              Loading consultation…
            </p>
          ) : !consult || consult.messages.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-[var(--text-secondary)]">
              No messages yet. A verified specialist will reply here once they
              join.
            </p>
          ) : (
            consult.messages.map((m) => {
              if (m.sender_role === "system") {
                return (
                  <div
                    key={m.id}
                    className="rounded-lg border border-[var(--border-divider)] bg-[var(--bg-card)] px-2.5 py-1.5 text-center text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    {m.content}
                  </div>
                );
              }
              const isMine = m.sender_role === role;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[12.5px] leading-snug ${
                      isMine
                        ? "bg-[var(--bg-header)] text-white"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
                    }`}
                  >
                    <div
                      className={`mb-0.5 text-[10px] font-bold ${
                        isMine ? "text-white/75" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {m.sender_name} · {formatMessageTime(m.created_at)}
                    </div>
                    <div>{m.content}</div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={threadEndRef} />
        </div>
      </div>
    </FloatingBottomSheet>
  );
}
