"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Trash2, X } from "lucide-react";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { VoiceMicButton } from "@/components/VoiceMicButton";

const ISSUE_CATEGORIES = [
  "Inspection findings mismatch",
  "Repair issue not fixed",
  "Price discrepancy / extra charge",
  "Damaged property",
  "Other",
];

export function ReportIssueModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    category: string;
    description: string;
    photoUrl: string | null;
  }) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string } | void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useBodyScrollLock(open);

  useEffect(() => {
    return () => {
      if (photoUrl && photoUrl.startsWith("blob:")) {
        URL.revokeObjectURL(photoUrl);
      }
    };
  }, [photoUrl]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoUrl && photoUrl.startsWith("blob:")) {
      URL.revokeObjectURL(photoUrl);
    }
    setPhotoUrl(URL.createObjectURL(file));
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!description.trim()) {
      setErrorMsg("Please describe what went wrong before submitting.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onSubmit({
        category,
        description: description.trim(),
        photoUrl,
      });
      if (res && !res.ok) {
        setErrorMsg(
          res.error || "Unable to submit issue report for this booking."
        );
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] flex w-full max-w-[var(--tm-shell-w)] items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Report an Issue"
    >
      <button
        type="button"
        aria-label="Close report modal"
        onClick={onClose}
        className="absolute inset-0 z-[65] cursor-default touch-none overscroll-contain bg-[#302421]/50"
      />

      <form
        onSubmit={handleFormSubmit}
        className="relative z-[70] flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t border-x border-[var(--border-subtle)] bg-[var(--bg-card)] animate-sheet-up"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE]" />

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-divider)] px-5 pt-4 pb-3">
          <div className="flex items-center gap-2.5 text-left">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--warning-bg)] text-[#D97706]">
              <AlertTriangle size={18} strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="font-display text-[17px] font-extrabold text-[var(--text-primary)]">
                Report Issue / Contact Admin
              </h2>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Funds pause automatically while ToolMate Admin mediates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
          <div>
            <span className="block text-left text-[12px] font-bold text-[var(--text-primary)]">
              What happened?
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ISSUE_CATEGORIES.map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={`rounded-lg border px-3 py-1.5 text-center text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                      active
                        ? "border-[1.5px] border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="block text-left">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="report-issue-description"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                Describe what went wrong *
              </label>
              <VoiceMicButton
                value={description}
                onChange={(nextVal) => {
                  setDescription(nextVal);
                  if (errorMsg) setErrorMsg(null);
                }}
                ariaLabel="Speak issue description"
              />
            </div>
            <textarea
              id="report-issue-description"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Describe what went wrong (e.g., water is still dripping from the AC tray after 20 minutes)..."
              className="mt-1.5 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
            />
            {errorMsg && (
              <p className="mt-1 text-[12px] font-semibold text-[var(--danger-fg)]">
                {errorMsg}
              </p>
            )}
          </div>

          <div>
            <span className="block text-left text-[12px] font-bold text-[var(--text-primary)]">
              Evidence Photo (Optional)
            </span>
            {photoUrl ? (
              <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                <img
                  src={photoUrl}
                  alt="Issue evidence preview"
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <span className="flex-1 text-left text-[12px] font-medium text-[var(--text-primary)]">
                  Evidence photo attached
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (photoUrl.startsWith("blob:")) {
                      URL.revokeObjectURL(photoUrl);
                    }
                    setPhotoUrl(null);
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--danger-fg)] transition-colors hover:bg-[var(--bg-subtle)]"
                  aria-label="Remove photo"
                >
                  <Trash2 size={14} strokeWidth={1.65} className="shrink-0" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Camera size={15} strokeWidth={1.75} className="shrink-0" />
                <span>Attach Photo Evidence</span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        <div className="flex shrink-0 gap-2.5 border-t border-[var(--border-divider)] bg-[var(--bg-card)] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[14px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-12 flex-[1.5] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white disabled:opacity-60"
          >
            Submit Issue Report
          </button>
        </div>
      </form>
    </div>
  );
}
