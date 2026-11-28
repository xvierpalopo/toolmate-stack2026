"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Trash2, X } from "lucide-react";

const ISSUE_CATEGORIES = [
  "Issue not fixed",
  "Still leaking / noisy",
  "Unexpected extra charge",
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
      className="fixed inset-0 z-[65] flex items-end justify-center p-0 @3xl:items-center @3xl:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report an Issue"
    >
      <button
        type="button"
        aria-label="Close report modal"
        onClick={onClose}
        className="absolute inset-0 z-[65] cursor-default bg-[#302421]/50"
      />

      <form
        onSubmit={handleFormSubmit}
        className="relative z-[70] flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border border-[#E6E1DE] bg-white animate-sheet-up @3xl:rounded-[20px]"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE] @3xl:hidden" />

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#EFECE9] px-5 pt-4 pb-3">
          <div className="flex items-center gap-2.5 text-left">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#FEF3C7] text-[#D97706]">
              <AlertTriangle size={18} strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="font-display text-[17px] font-extrabold text-[#302421]">
                Report an Issue
              </h2>
              <p className="text-[12px] text-[#6B625E]">
                Escrow payout pauses automatically during review
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
          <div>
            <span className="block text-left text-[12px] font-bold text-[#302421]">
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
                        ? "border-[1.5px] border-[#E63E32] bg-[#FEECEB] text-[#E63E32]"
                        : "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:bg-[#FAF8F7]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-left">
            <span className="block text-[12px] font-bold text-[#302421]">
              Describe what went wrong *
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Describe what went wrong (e.g., water is still dripping from the AC tray after 20 minutes)..."
              className="mt-1.5 w-full resize-none rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-[13px] text-[#302421] placeholder:text-[#9C928E] focus:border-[#E63E32] focus:bg-white focus:outline-none"
            />
            {errorMsg && (
              <p className="mt-1 text-[12px] font-semibold text-[#B91C1C]">
                {errorMsg}
              </p>
            )}
          </label>

          <div>
            <span className="block text-left text-[12px] font-bold text-[#302421]">
              Evidence Photo (Optional)
            </span>
            {photoUrl ? (
              <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-2">
                <img
                  src={photoUrl}
                  alt="Issue evidence preview"
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <span className="flex-1 text-left text-[12px] font-medium text-[#302421]">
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#B91C1C] transition-colors hover:bg-[#FAF8F7]"
                  aria-label="Remove photo"
                >
                  <Trash2 size={14} strokeWidth={1.65} className="shrink-0" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#D6CFCB] bg-[#F6F6F6] text-[12.5px] font-semibold text-[#6B625E] transition-colors hover:bg-[#FAF8F7] hover:text-[#302421]"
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

        <div className="flex shrink-0 gap-2.5 border-t border-[#EFECE9] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[#E6E1DE] bg-white font-display text-[14px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-12 flex-[1.5] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white disabled:opacity-60"
          >
            Submit Issue Report
          </button>
        </div>
      </form>
    </div>
  );
}
