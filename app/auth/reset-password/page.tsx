"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import { resolveText } from "@/lib/demoLocalization";
import { isValidUserRole, PASSWORD_RESET_LINK_TTL_MINUTES } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import type { UserRole } from "@/types/database";

type RecoveryPhase = "checking" | "ready" | "invalid" | "success";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { t, tr, locale } = useLanguage();
  const [phase, setPhase] = useState<RecoveryPhase>("checking");
  const [invalidReason, setInvalidReason] = useState<BilingualText>(
    bi(
      "This password reset link is invalid or has expired. Request a new link to continue.",
      "Tautan atur ulang ini tidak valid atau sudah kedaluwarsa. Minta tautan baru untuk melanjutkan."
    )
  );

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );
  const [resolvedRole, setResolvedRole] = useState<UserRole>("homeowner");

  async function resolveRoleFromSession(user?: {
    id?: string;
    user_metadata?: Record<string, unknown>;
  } | null): Promise<UserRole> {
    const metaRole = user?.user_metadata?.role;
    if (isValidUserRole(metaRole)) {
      return metaRole;
    }
    if (user?.id) {
      try {
        const { data } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();
        if (isValidUserRole(data?.role)) {
          return data.role;
        }
      } catch {
        // Fallback to homeowner if profile lookup fails
      }
    }
    return "homeowner";
  }

  useEffect(() => {
    let active = true;

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        setPhase("ready");
      }
    });

    async function verifyRecoveryLink() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
          window.location.hash.startsWith("#")
            ? window.location.hash.slice(1)
            : ""
        );

        const urlError =
          searchParams.get("error_description") ||
          hashParams.get("error_description") ||
          searchParams.get("error") ||
          hashParams.get("error");

        if (urlError) {
          if (active) {
            setInvalidReason(
              bi(
                "Your password reset link has expired or was already used. Request a new link below.",
                "Tautan atur ulang sudah kedaluwarsa atau sudah dipakai. Minta tautan baru di bawah."
              )
            );
            setPhase("invalid");
          }
          return;
        }

        const code = searchParams.get("code");
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!active) return;
          if (error || !data?.session) {
            setInvalidReason(
              bi(
                "Your password reset link has expired or could not be verified. Request a new link below.",
                "Tautan atur ulang sudah kedaluwarsa atau tidak bisa diverifikasi. Minta tautan baru di bawah."
              )
            );
            setPhase("invalid");
            return;
          }
          setPhase("ready");
          return;
        }

        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (!active) return;
          if (error || !data?.session) {
            setInvalidReason(
              bi(
                "Your recovery session has expired. Request a fresh password reset link below.",
                "Sesi pemulihan sudah berakhir. Minta tautan atur ulang yang baru di bawah."
              )
            );
            setPhase("invalid");
            return;
          }
          setPhase("ready");
          return;
        }

        const { data: sessionData } = await supabase.auth.getSession();
        if (!active) return;
        if (sessionData?.session) {
          setPhase("ready");
        } else {
          setPhase("invalid");
        }
      } catch {
        if (active) {
          setPhase("invalid");
        }
      }
    }

    void verifyRecoveryLink();

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const hasMinLength = password.length >= 8;
  const hasConfirm = confirmPassword.length > 0;
  const passwordsMatch = hasConfirm && password === confirmPassword;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!hasMinLength) {
      setErrorMsg(
        bi(
          "Password must be at least 8 characters.",
          "Kata sandi minimal 8 karakter."
        )
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(bi("Passwords do not match.", "Kata sandi belum sama."));
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMsg(
          error.message ||
            bi(
              "Unable to update password right now.",
              "Kata sandi belum bisa diperbarui sekarang."
            )
        );
        return;
      }
      const nextRole = await resolveRoleFromSession(data?.user ?? null);
      setResolvedRole(nextRole);
      setPhase("success");
    } catch {
      setErrorMsg(
        bi(
          "Network error. Please try again.",
          "Koneksi terputus. Silakan coba lagi."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      data-i18n-native="true"
      className="flex min-h-dvh flex-1 flex-col bg-[var(--bg-canvas)]"
    >
      <header className="bg-[var(--bg-header)] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-10 text-white">
        <div className="relative flex min-h-[40px] items-center justify-center">
          <Link
            href="/"
            aria-label={tr("Back to sign in", "Kembali ke halaman masuk")}
            className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft size={18} strokeWidth={1.75} />
          </Link>
          <LogoLockup variant="dark" size="sm" />
          <div className="absolute right-0">
            <LanguageTogglePill variant="dark" />
          </div>
        </div>
      </header>

      <section className="relative z-10 mx-4 -mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left">
        <h1 className="font-display text-[20px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {tr("Set New Password", "Buat Kata Sandi Baru")}
        </h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          {tr(
            "Choose a strong password for your ToolMate account.",
            "Pilih kata sandi yang kuat untuk akun ToolMate Anda."
          )}
        </p>

        {phase === "checking" && (
          <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <ToolParadeLoader
              size="sm"
              label={tr(
                "Verifying your reset link...",
                "Memeriksa tautan atur ulang..."
              )}
            />
          </div>
        )}

        {phase === "invalid" && (
          <div className="mt-4 space-y-4">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#B91C1C]/30 bg-[var(--danger-bg)] p-3.5 text-[12.5px] text-[var(--danger-fg)]"
            >
              <AlertCircle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
              />
              <div>
                <div className="font-bold">
                  {tr(
                    "Reset link expired or invalid",
                    "Tautan kedaluwarsa atau tidak valid"
                  )}
                </div>
                <p className="mt-0.5 leading-snug text-[var(--text-primary)]">
                  {resolveText(locale, invalidReason)}
                </p>
                <p className="mt-1 leading-snug text-[var(--text-secondary)]">
                  {tr(
                    `Reset links work once and expire ${PASSWORD_RESET_LINK_TTL_MINUTES} minutes after they are sent.`,
                    `Tautan atur ulang hanya bisa dipakai sekali dan berlaku ${PASSWORD_RESET_LINK_TTL_MINUTES} menit sejak dikirim.`
                  )}
                </p>
              </div>
            </div>

            <Link
              href="/auth/forgot-password"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95"
            >
              {tr("Request New Reset Link", "Minta Tautan Baru")}
            </Link>

            <Link
              href="/"
              className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              {tr("Back to Sign In", "Kembali ke Halaman Masuk")}
            </Link>
          </div>
        )}

        {phase === "success" && (
          <div className="mt-4 space-y-4">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-[12.5px] text-[var(--success-fg)]"
            >
              <CheckCircle2
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
              />
              <div>
                <div className="font-bold">
                  {tr("Password updated", "Kata sandi diperbarui")}
                </div>
                <p className="mt-0.5 leading-snug text-[var(--text-primary)]">
                  {tr(
                    "Your password has been saved. You can continue straight into ToolMate or sign in again.",
                    "Kata sandi baru sudah tersimpan. Anda bisa langsung lanjut ke ToolMate atau masuk lagi."
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  resolvedRole === "technician" ? "/tech/jobs" : "/home"
                )
              }
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95"
            >
              {resolvedRole === "technician"
                ? tr("Continue to Dashboard", "Lanjut ke Dasbor")
                : tr("Continue to Home", "Lanjut ke Beranda")}
            </button>

            <Link
              href="/"
              className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              {tr("Back to Sign In", "Kembali ke Halaman Masuk")}
            </Link>
          </div>
        )}

        {phase === "ready" && (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="reset-password"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                {tr("New Password", "Kata Sandi Baru")}
              </label>
              <div className="relative mt-1">
                <Lock
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  id="reset-password"
                  type={showPw ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder={tr("At least 8 characters", "Minimal 8 karakter")}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={
                    showPw
                      ? tr("Hide password", "Sembunyikan kata sandi")
                      : tr("Show password", "Tampilkan kata sandi")
                  }
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  {showPw ? (
                    <EyeOff size={16} strokeWidth={1.65} />
                  ) : (
                    <Eye size={16} strokeWidth={1.65} />
                  )}
                </button>
              </div>
              <div
                className={`mt-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold ${
                  hasMinLength ? "text-[var(--success-fg)]" : "text-[var(--text-secondary)]"
                }`}
              >
                <Check size={12} strokeWidth={2.2} />
                <span>{tr("Minimum 8 characters", "Minimal 8 karakter")}</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                {tr("Confirm New Password", "Ulangi Kata Sandi Baru")}
              </label>
              <div className="relative mt-1">
                <Lock
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  id="reset-confirm-password"
                  type={showConfirmPw ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder={tr(
                    "Re-enter your new password",
                    "Ketik ulang kata sandi baru"
                  )}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={
                    showConfirmPw
                      ? tr("Hide confirm password", "Sembunyikan ulangan kata sandi")
                      : tr("Show confirm password", "Tampilkan ulangan kata sandi")
                  }
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  {showConfirmPw ? (
                    <EyeOff size={16} strokeWidth={1.65} />
                  ) : (
                    <Eye size={16} strokeWidth={1.65} />
                  )}
                </button>
              </div>
              {hasConfirm && (
                <div
                  className={`mt-1.5 text-[11.5px] font-semibold ${
                    passwordsMatch ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"
                  }`}
                >
                  {passwordsMatch
                    ? tr("Passwords match", "Kata sandi sudah sama")
                    : tr("Passwords do not match", "Kata sandi belum sama")}
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-1.5 rounded-xl border border-[#B91C1C]/30 bg-[var(--danger-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--danger-fg)]"
              >
                <AlertCircle
                  size={14}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                />
                <span>{resolveText(locale, errorMsg)}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !hasMinLength || !passwordsMatch}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              {submitting
                ? tr("Updating Password...", "Memperbarui Kata Sandi...")
                : tr("Update Password", "Perbarui Kata Sandi")}
            </button>
          </form>
        )}
      </section>

      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          {t("login.support")}
        </p>
      </div>
    </div>
  );
}
