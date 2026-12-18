"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ChevronLeft, Mail, RotateCw } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import { useLanguage } from "@/components/LanguageProvider";
import {
  PASSWORD_RESET_LINK_TTL_MINUTES,
  PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
  validateForgotPasswordInput,
} from "@/lib/auth";
import { bi, type BilingualText } from "@/lib/i18n";
import { resolveText } from "@/lib/demoLocalization";


export default function ForgotPasswordPage() {
  const { t, tr, locale } = useLanguage();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  // Deadline-based so the countdown stays accurate when the tab is backgrounded.
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldownUntil <= 0) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldown(left);
      if (left === 0) setCooldownUntil(0);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  function startCooldown() {
    setCooldownUntil(Date.now() + PASSWORD_RESET_RESEND_COOLDOWN_SECONDS * 1000);
  }

  async function requestReset(targetEmail: string) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok) {
        if (res.status === 429) {
          const retryAfter = Number(res.headers.get("retry-after"));
          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            setCooldownUntil(Date.now() + retryAfter * 1000);
          }
        }
        setErrorMsg(
          json?.error ||
            bi(
              "Unable to send reset instructions right now.",
              "Petunjuk atur ulang belum bisa dikirim sekarang."
            )
        );
        return;
      }
      setSentEmail(targetEmail);
      startCooldown();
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const validation = validateForgotPasswordInput({ email });
    if (!validation.ok || !validation.data) {
      setErrorMsg(
        validation.error ||
          bi("Enter a valid email address.", "Masukkan alamat email yang valid.")
      );
      return;
    }

    await requestReset(validation.data.email);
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
          {tr("Reset Password", "Atur Ulang Kata Sandi")}
        </h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          {tr(
            "Enter the email linked to your ToolMate account. We will send you a password reset link.",
            "Masukkan email akun ToolMate Anda. Kami akan mengirim tautan untuk mengatur ulang kata sandi."
          )}
        </p>

        {sentEmail ? (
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
                  {tr("Reset request received", "Permintaan sudah kami terima")}
                </div>
                <p className="mt-0.5 leading-snug text-[var(--text-primary)]">
                  {tr("If an account exists for", "Jika ada akun dengan email")}{" "}
                  <span className="font-semibold">{sentEmail}</span>
                  {tr(
                    ", check your inbox for reset instructions.",
                    ", cek kotak masuk untuk petunjuk atur ulang kata sandi."
                  )}
                </p>
                <p className="mt-1 leading-snug text-[var(--text-secondary)]">
                  {tr(
                    `The link works once and expires in ${PASSWORD_RESET_LINK_TTL_MINUTES} minutes.`,
                    `Tautan hanya bisa dipakai sekali dan berlaku ${PASSWORD_RESET_LINK_TTL_MINUTES} menit.`
                  )}
                </p>
              </div>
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
              type="button"
              disabled={submitting || cooldown > 0}
              onClick={() => void requestReset(sentEmail)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
            >
              <RotateCw size={14} strokeWidth={1.85} />
              <span>
                {submitting
                  ? tr("Sending...", "Mengirim...")
                  : cooldown > 0
                    ? tr(
                        `Resend link in ${cooldown}s`,
                        `Kirim ulang dalam ${cooldown} dtk`
                      )
                    : tr("Resend Reset Link", "Kirim Ulang Tautan")}
              </span>
            </button>

            <Link
              href="/"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--bg-header)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95"
            >
              {tr("Back to Sign In", "Kembali ke Halaman Masuk")}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                {t("login.email")}
              </label>
              <div className="relative mt-1">
                <Mail
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={tr("you@example.com", "nama@email.com")}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>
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
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              {submitting
                ? tr("Sending...", "Mengirim...")
                : tr("Send Reset Link", "Kirim Tautan Atur Ulang")}
            </button>
          </form>
        )}
      </section>

      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          {tr("Remembered your password?", "Sudah ingat kata sandi?")}{" "}
          <Link
            href="/"
            className="font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
          >
            {t("login.signIn")}
          </Link>
        </p>
        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          {t("login.support")}
        </p>
      </div>
    </div>
  );
}
