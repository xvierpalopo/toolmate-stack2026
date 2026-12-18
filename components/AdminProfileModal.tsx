"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import { resolveText } from "@/lib/demoLocalization";

export interface AdminProfileSession {
  sub: string;
  email: string;
  name: string;
  avatar_url: string | null;
  role?: string;
}

interface AdminProfileModalProps {
  open: boolean;
  admin: AdminProfileSession;
  onClose: () => void;
  onUpdated: (updated: AdminProfileSession) => void;
}

const MAX_AVATAR_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function AdminProfileModal({
  open,
  admin,
  onClose,
  onUpdated,
}: AdminProfileModalProps) {
  const { tr, locale } = useLanguage();
  const [section, setSection] = useState<"profile" | "password">("profile");
  const [nameInput, setNameInput] = useState(admin.name);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(admin.avatar_url);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string | BilingualText;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  if (!open) return null;

  function handlePickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.has((file.type || "").toLowerCase())) {
      setFeedback({
        type: "err",
        text: bi("Please choose a JPG, PNG, or WebP photo.", "Pilih foto JPG, PNG, atau WebP."),
      });
      return;
    }
    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      setFeedback({
        type: "err",
        text: bi("Profile photo must be 3 MB or smaller.", "Ukuran foto profil maksimal 3 MB."),
      });
      return;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const localUrl = URL.createObjectURL(file);
    objectUrlRef.current = localUrl;
    setSelectedFile(file);
    setPreviewUrl(localUrl);
    setFeedback(null);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (savingProfile) return;
    const trimmedName = nameInput.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setFeedback({
        type: "err",
        text: bi("Display name must be between 2 and 80 characters.", "Nama tampilan harus 2 sampai 80 karakter."),
      });
      return;
    }

    setSavingProfile(true);
    setFeedback(null);
    try {
      let res: Response;
      if (selectedFile) {
        const formData = new FormData();
        formData.append("name", trimmedName);
        formData.append("photo", selectedFile);
        res = await fetch("/api/admin/profile", {
          method: "PATCH",
          body: formData,
        });
      } else {
        res = await fetch("/api/admin/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmedName }),
        });
      }
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { admin?: AdminProfileSession };
      } | null;

      if (!res.ok || !json?.ok || !json.data?.admin) {
        setFeedback({
          type: "err",
          text:
            json?.error ||
            bi(
              "Could not update your profile. Please try again.",
              "Profil belum bisa diperbarui. Silakan coba lagi."
            ),
        });
        return;
      }

      setSelectedFile(null);
      setPreviewUrl(json.data.admin.avatar_url);
      onUpdated(json.data.admin);
      setFeedback({
        type: "ok",
        text: bi("Profile updated.", "Profil diperbarui."),
      });
    } catch {
      setFeedback({
        type: "err",
        text: bi("Connection issue. Please try again.", "Koneksi terganggu. Silakan coba lagi."),
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (savingPassword) return;
    if (!currentPassword) {
      setFeedback({
        type: "err",
        text: bi("Please enter your current password.", "Masukkan kata sandi saat ini."),
      });
      return;
    }
    if (newPassword.length < 8) {
      setFeedback({
        type: "err",
        text: bi("New password must be at least 8 characters.", "Kata sandi baru minimal 8 karakter."),
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({
        type: "err",
        text: bi("New password and confirmation do not match.", "Kata sandi baru dan konfirmasinya tidak sama."),
      });
      return;
    }

    setSavingPassword(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok) {
        setFeedback({
          type: "err",
          text:
            json?.error ||
            bi(
              "Could not update password. Please try again.",
              "Kata sandi belum bisa diperbarui. Silakan coba lagi."
            ),
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        type: "ok",
        text: bi("Password updated successfully.", "Kata sandi berhasil diperbarui."),
      });
    } catch {
      setFeedback({
        type: "err",
        text: bi("Connection issue. Please try again.", "Koneksi terganggu. Silakan coba lagi."),
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr("Staff Profile Settings", "Pengaturan Profil Staf")}
      data-i18n-native="true"
      data-testid="admin-profile-modal"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 bg-[var(--bg-header)] px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
              src={previewUrl}
              name={nameInput || admin.name}
              size="md"
              tone="accent"
            />
            <div className="min-w-0">
              <div className="truncate font-display text-[15px] font-extrabold text-white">
                {admin.name}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/80">
                <span className="truncate">{admin.email}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label={tr("Close profile modal", "Tutup profil")}
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <X size={15} />
          </button>
        </div>

        {/* Role Strip & Section Switcher */}
        <div className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle)] px-5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-fg)]">
              <ShieldCheck size={12} />
              <span>
                {!admin.role || admin.role === "Operations Admin"
                  ? tr("Operations Admin", "Admin Operasional")
                  : admin.role}
              </span>
            </span>
            <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setSection("profile");
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                  section === "profile"
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <User size={12} />
                <span>{tr("Profile", "Profil")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSection("password");
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                  section === "password"
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <KeyRound size={12} />
                <span>{tr("Password", "Kata Sandi")}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {feedback && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[12px] font-semibold ${
                feedback.type === "err"
                  ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-title)]"
                  : "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
              }`}
            >
              {feedback.type === "err" ? (
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              ) : (
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
              )}
              <span>{resolveText(locale, feedback.text)}</span>
            </div>
          )}

          {section === "profile" ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Photo Upload */}
              <div className="flex items-center gap-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <UserAvatar
                  src={previewUrl}
                  name={nameInput || admin.name}
                  size="lg"
                  tone="dark"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                    {tr("Profile Photo", "Foto Profil")}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {tr("JPG, PNG, or WebP up to 3 MB.", "JPG, PNG, atau WebP maksimal 3 MB.")}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePickPhoto}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11.5px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <Camera size={12} />
                    <span>
                      {selectedFile
                        ? tr("Change Selected Photo", "Ganti Foto Terpilih")
                        : tr("Upload Photo", "Unggah Foto")}
                    </span>
                  </button>
                </div>
              </div>

              {/* Display Name */}
              <div>
                <label
                  htmlFor="admin-profile-name"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {tr("Display Name", "Nama Tampilan")}
                </label>
                <input
                  id="admin-profile-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>

              {/* Read-only Email */}
              <div>
                <label
                  htmlFor="admin-profile-email"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {tr("Staff Email", "Email Staf")}
                </label>
                <input
                  id="admin-profile-email"
                  type="email"
                  value={admin.email}
                  readOnly
                  disabled
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 text-[13px] text-[var(--text-secondary)]"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile || nameInput.trim().length < 2}
                className="tm-tactile flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white disabled:opacity-60"
              >
                {savingProfile ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>{tr("Saving changes...", "Menyimpan perubahan...")}</span>
                  </>
                ) : (
                  <span>{tr("Save Changes", "Simpan Perubahan")}</span>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label
                  htmlFor="admin-current-password"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {tr("Current Password", "Kata Sandi Saat Ini")}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-current-password"
                    type={showCurrent ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder={tr("Enter current password", "Masukkan kata sandi saat ini")}
                    className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-10 pl-3.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showCurrent
                        ? tr("Hide current password", "Sembunyikan kata sandi saat ini")
                        : tr("Show current password", "Tampilkan kata sandi saat ini")
                    }
                    onClick={() => setShowCurrent((v) => !v)}
                    className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-new-password"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {tr("New Password", "Kata Sandi Baru")}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-new-password"
                    type={showNew ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={tr("At least 8 characters", "Minimal 8 karakter")}
                    className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-10 pl-3.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showNew
                        ? tr("Hide new password", "Sembunyikan kata sandi baru")
                        : tr("Show new password", "Tampilkan kata sandi baru")
                    }
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {tr("Confirm New Password", "Konfirmasi Kata Sandi Baru")}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-confirm-password"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={tr("Re-enter new password", "Ketik ulang kata sandi baru")}
                    className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-10 pl-3.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirm
                        ? tr("Hide confirm password", "Sembunyikan konfirmasi kata sandi")
                        : tr("Show confirm password", "Tampilkan konfirmasi kata sandi")
                    }
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={
                  savingPassword ||
                  !currentPassword ||
                  newPassword.length < 8 ||
                  confirmPassword.length < 8
                }
                className="tm-tactile flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--bg-header)] px-4 font-display text-[13.5px] font-bold text-white disabled:opacity-60"
              >
                {savingPassword ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>{tr("Updating password...", "Memperbarui kata sandi...")}</span>
                  </>
                ) : (
                  <span>{tr("Update Password", "Perbarui Kata Sandi")}</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
