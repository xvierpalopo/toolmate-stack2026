"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Trash2, X } from "lucide-react";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { VoiceMicButton } from "@/components/VoiceMicButton";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";

const ISSUE_CATEGORIES: { value: string; en: string; id: string }[] = [
  {
    value: "Inspection findings mismatch",
    en: "Inspection findings mismatch",
    id: "Temuan pengecekan tidak sesuai",
  },
  {
    value: "Repair issue not fixed",
    en: "Repair issue not fixed",
    id: "Masalah perbaikan belum beres",
  },
  {
    value: "Price discrepancy / extra charge",
    en: "Price discrepancy / extra charge",
    id: "Selisih harga / biaya tambahan",
  },
  {
    value: "Damaged property",
    en: "Damaged property",
    id: "Ada bagian yang rusak",
  },
  {
    value: "Other",
    en: "Other",
    id: "Lainnya",
  },
];

export function ReportIssueModal({
  open,
  onClose,
  onSubmit,
  bookingId,
}: {
  open: boolean;
  onClose: () => void;
  bookingId?: string | null;
  onSubmit: (payload: {
    category: string;
    description: string;
    photoUrl: string | null;
  }) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string } | void;
}) {
  const { tr } = useLanguage();
  const { authFetch, activeBookingId } = useDemoApp();
  const resolvedBookingId = bookingId ?? activeBookingId ?? null;
  const fileRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0].value);
  const [description, setDescription] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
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

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoUrl && photoUrl.startsWith("blob:")) {
      URL.revokeObjectURL(photoUrl);
    }
    const localPreview = URL.createObjectURL(file);
    setPhotoUrl(localPreview);
    setUploadedPhotoUrl(null);
    setUploadError(null);
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      formData.append("folder", "dispute");
      if (resolvedBookingId) {
        formData.append("bookingId", resolvedBookingId);
      }
      const res = await authFetch("/api/bookings/upload-proof", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        data?: { url?: string };
        error?: string;
      } | null;
      const finalUrl = json?.url || json?.data?.url || null;
      if (!res.ok || !json?.ok || !finalUrl) {
        setUploadError(
          json?.error || "Could not upload this photo. Please try another image."
        );
        return;
      }
      setUploadedPhotoUrl(finalUrl);
    } catch {
      setUploadError("Could not upload this photo. Please try again.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || uploadingPhoto) return;
    if (!description.trim()) {
      setErrorMsg("Please describe what went wrong before submitting.");
      return;
    }
    if (photoUrl && !uploadedPhotoUrl) {
      setErrorMsg(
        uploadError ||
          "Please wait for your photo upload to finish, or remove the photo."
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onSubmit({
        category,
        description: description.trim(),
        photoUrl: uploadedPhotoUrl,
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
      data-i18n-native="true"
      className="fixed inset-y-0 left-1/2 -translate-x-1/2 z-[65] flex w-full max-w-[var(--tm-shell-w)] items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={tr("Report an Issue", "Laporkan Kendala")}
    >
      <button
        type="button"
        aria-label={tr("Close report modal", "Tutup modal laporan")}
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
                {tr("Report Issue / Contact Admin", "Laporkan Kendala / Hubungi Admin")}
              </h2>
              <p className="text-[12px] text-[var(--text-secondary)]">
                {tr("Funds pause automatically while ToolMate Admin mediates", "Pencairan dana ditahan otomatis selama Admin ToolMate memediasi")}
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
              {tr("What happened?", "Apa yang terjadi?")}
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ISSUE_CATEGORIES.map((item) => {
                const active = category === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setCategory(item.value)}
                    className={`rounded-lg border px-3 py-1.5 text-center text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                      active
                        ? "border-[1.5px] border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {tr(item.en, item.id)}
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
                {tr("Describe what went wrong *", "Jelaskan kendalanya *")}
              </label>
              <VoiceMicButton
                value={description}
                onChange={(nextVal) => {
                  setDescription(nextVal);
                  if (errorMsg) setErrorMsg(null);
                }}
                ariaLabel={tr("Speak issue description", "Ucapkan penjelasan kendala")}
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
              placeholder={tr(
                "Describe what went wrong (e.g., water is still dripping from the AC tray after 20 minutes)...",
                "Jelaskan kendalanya (mis. air masih menetes dari bak AC setelah 20 menit)..."
              )}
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
              {tr("Evidence Photo (Optional)", "Foto Bukti (Opsional)")}
            </span>
            {photoUrl ? (
              <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                <img
                  src={photoUrl}
                  alt={tr("Issue evidence preview", "Pratinjau foto bukti")}
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <span className="flex-1 text-left text-[12px] font-medium text-[var(--text-primary)]">
                  {uploadingPhoto
                    ? tr("Uploading photo...", "Mengunggah foto...")
                    : uploadError
                      ? tr("Upload failed", "Gagal mengunggah")
                      : tr("Evidence photo uploaded", "Foto bukti terunggah")}
                </span>
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => {
                    if (photoUrl.startsWith("blob:")) {
                      URL.revokeObjectURL(photoUrl);
                    }
                    setPhotoUrl(null);
                    setUploadedPhotoUrl(null);
                    setUploadError(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--danger-fg)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                  aria-label={tr("Remove photo", "Hapus foto")}
                >
                  <Trash2 size={14} strokeWidth={1.65} className="shrink-0" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileRef.current?.click()}
                className="mt-1.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                <Camera size={15} strokeWidth={1.75} className="shrink-0" />
                <span>{tr("Attach Photo Evidence", "Lampirkan Foto Bukti")}</span>
              </button>
            )}
            {uploadError && (
              <p className="mt-1 text-[11.5px] font-semibold text-[var(--danger-fg)]">
                {uploadError}
              </p>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </div>
        </div>

        <div className="flex shrink-0 gap-2.5 border-t border-[var(--border-divider)] bg-[var(--bg-card)] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            {tr("Cancel", "Batal")}
          </button>
          <button
            type="submit"
            disabled={submitting || uploadingPhoto}
            className="h-12 flex-[1.5] rounded-xl bg-[var(--accent-primary)] px-3 font-display text-[13.5px] font-bold leading-tight text-white disabled:opacity-60"
          >
            {uploadingPhoto
              ? tr("Uploading photo...", "Mengunggah foto...")
              : submitting
                ? tr("Submitting...", "Mengirim...")
                : tr("Submit Issue Report", "Kirim Laporan Kendala")}
          </button>
        </div>
      </form>
    </div>
  );
}
