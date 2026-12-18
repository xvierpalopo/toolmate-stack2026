"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { HandyOrbitHero } from "@/components/HandyOrbitHero";
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import { useLanguage } from "@/components/LanguageProvider";
import { useDemoApp } from "@/components/DemoAppProvider";
import { savePendingVerification } from "@/lib/auth";
import { localizeMessage } from "@/lib/demoLocalization";

export default function LoginPage() {
  const router = useRouter();
  const { signInWithPassword, authLoading } = useDemoApp();
  const { t, tr, locale } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading) return;
    setErrorMsg(null);
    setUnconfirmedEmail(null);
    const res = await signInWithPassword({ email, password });
    if (!res.ok || !res.data) {
      setErrorMsg(
        res.error
          ? localizeMessage(locale, res.error)
          : tr(
              "Incorrect email or password. Please try again.",
              "Email atau kata sandi salah. Silakan coba lagi."
            )
      );
      if (res.code === "EMAIL_NOT_CONFIRMED") {
        setUnconfirmedEmail(email.trim().toLowerCase());
      }
      return;
    }
    router.push(res.data.role === "technician" ? "/tech/jobs" : "/home");
  }

  return (
    <div
      data-i18n-native="true"
      className="flex min-h-dvh flex-1 flex-col bg-[var(--bg-canvas)]"
    >
      {/* Dark Cocoa Header with Grok-Style Orbiting Handy Hero */}
      <header className="bg-[var(--bg-header)] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-11 text-white">
        <div className="flex items-center justify-between gap-2">
          <LogoLockup variant="dark" size="md" />
          <LanguageTogglePill variant="dark" />
        </div>

        <div className="mt-2 flex flex-col items-center text-center">
          <HandyOrbitHero variant="login" pose="idle" />
          <h1 className="mt-1 font-display text-[22px] font-extrabold leading-[1.2] tracking-tight text-white">
            {t("login.heroTitle")}
          </h1>
        </div>
      </header>

      {/* Overlapping White Form Card */}
      <section className="relative z-10 mx-4 -mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left">
        <h2 className="font-display text-[20px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {t("login.welcomeBack")}
        </h2>
        <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
          {t("login.subtitle")}
        </p>

        <form onSubmit={handleLogin} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="login-email"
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
                id="login-email"
                type="email"
                required
                autoComplete="email"
                placeholder={tr("you@example.com", "nama@email.com")}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                  if (unconfirmedEmail) setUnconfirmedEmail(null);
                }}
                className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                {t("login.password")}
              </label>
              <Link
                href="/auth/forgot-password"
                className="text-[11.5px] font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
              >
                {t("login.forgotPassword")}
              </Link>
            </div>
            <div className="relative mt-1">
              <Lock
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
              />
              <input
                id="login-password"
                type={showPw ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder={t("login.passwordPlaceholder")}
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
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-[#B91C1C]/30 bg-[var(--danger-bg)] px-3 py-2.5 text-[12px] font-semibold text-[var(--danger-fg)]"
            >
              <div className="flex items-start gap-1.5">
                <AlertCircle
                  size={14}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                />
                <span>{errorMsg}</span>
              </div>
              {unconfirmedEmail && (
                <button
                  type="button"
                  onClick={() => {
                    savePendingVerification({ email: unconfirmedEmail });
                    router.push(
                      `/auth/verify-email?email=${encodeURIComponent(unconfirmedEmail)}&resend=1`
                    );
                  }}
                  className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[var(--accent-primary)] px-3 text-[12px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  {tr("Verify email now", "Verifikasi email sekarang")}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
          >
            {authLoading ? t("login.signingIn") : t("login.signIn")}
          </button>
        </form>
      </section>

      {/* Bottom Links & Try Instant Demo */}
      <div className="flex flex-1 flex-col justify-between gap-4 px-4 pt-5 pb-8">
        <div className="space-y-1.5 text-center">
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            {t("login.noAccount")}{" "}
            <Link
              href="/signup"
              className="font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
            >
              {t("login.signUp")}
            </Link>
          </p>
          <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            {t("login.support")}
          </p>
        </div>

        <Link
          href="/demo"
          className="flex h-12 w-full items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 text-center font-display text-[14px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          {t("login.tryDemo")}
        </Link>
      </div>
    </div>
  );
}
