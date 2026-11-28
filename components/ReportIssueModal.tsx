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
  }) => void;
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

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!description.trim()) {
      setErrorMsg("Please describe what went wrong before submitting.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    onSubmit({
      category,
      description: description.trim(),
      photoUrl,
    });
    setSubmitting(false);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#302421]/50 p-0 @3xl:items-center @3xl:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report an Issue"
    >
      <button
        type="button"
        aria-label="Close report modal"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <form
        onSubmit={handleFormSubmit}
        className="relative z-10 w-full max-w-md rounded-t-[28px] border border-[#EFE3DE] bg-white p-5 shadow-card animate-sheet-up @3xl:rounded-[24px]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E3D6D1] @3xl:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#FEF3C7] text-[#D97706]">
              <AlertTriangle size={18} strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="font-display text-[17px] font-extrabold text-[#302421]">
                Report an Issue
              </h2>
              <p className="text-[12px] text-[#7A6A65]">
                Escrow payout pauses automatically during review
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3ECE9] text-[#302421]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Category Chips */}
        <div className="mt-4">
          <span className="block text-[12px] font-bold text-[#302421]">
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
                  className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? "border-[#E63E32] bg-[#FFD5CF] text-[#E63E32]"
                      : "border-[#EFE3DE] bg-[#FFF8F5] text-[#302421] hover:border-[#E63E32]"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <label className="mt-4 block">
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
            className="mt-1.5 w-full resize-none rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] p-3 text-[13px] text-[#302421] placeholder:text-[#A8968F] focus:border-[#E63E32] focus:outline-none"
          />
        </label>
        {errorMsg && (
          <p className="mt-1 text-[12px] font-semibold text-[#B91C1C]">
            {errorMsg}
          </p>
        )}

        {/* Optional Photo Upload */}
        <div className="mt-3">
          <span className="block text-[12px] font-bold text-[#302421]">
            Evidence Photo (Optional)
          </span>
          {photoUrl ? (
            <div className="mt-1.5 flex items-center gap-3 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] p-2">
              <img
                src={photoUrl}
                alt="Issue evidence preview"
                className="h-14 w-14 rounded-[10px] object-cover"
              />
              <span className="flex-1 text-[12px] font-medium text-[#302421]">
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
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#B91C1C]"
                aria-label="Remove photo"
              >
                <Trash2 size={14} strokeWidth={1.65} className="shrink-0" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-1.5 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#D6CCC8] bg-[#FFF8F5] text-[12.5px] font-semibold text-[#7A6A65] hover:border-[#E63E32] hover:text-[#E63E32]"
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

        {/* Actions */}
        <div className="mt-4 flex gap-2.5 pb-[max(4px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-[14px] border border-[#EFE3DE] bg-white font-display text-[14px] font-bold text-[#7A6A65]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-12 flex-[1.5] rounded-[14px] bg-[#E63E32] font-display text-[14px] font-bold text-white shadow-cta transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            Submit Issue Report
          </button>
        </div>
      </form>
    </div>
  );
}
