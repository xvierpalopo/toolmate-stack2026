"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ChevronLeft, Mail, RotateCw } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { validateForgotPasswordInput } from "@/lib/auth";

const RESEND_COOLDOWN_SECONDS = 60;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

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
        setErrorMsg(
          json?.error || "Unable to send reset instructions right now."
        );
        return;
      }
      setSentEmail(targetEmail);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const validation = validateForgotPasswordInput({ email });
    if (!validation.ok || !validation.data) {
      setErrorMsg(validation.error || "Enter a valid email address.");
      return;
    }

    await requestReset(validation.data.email);
  }

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[var(--bg-canvas)]">
      <header className="bg-[var(--bg-header)] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-10 text-white">
        <div className="relative flex min-h-[40px] items-center justify-center">
          <Link
            href="/"
            aria-label="Back to sign in"
            className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft size={18} strokeWidth={1.75} />
          </Link>
          <LogoLockup variant="dark" size="sm" />
        </div>
      </header>

      <section className="relative z-10 mx-4 -mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left">
        <h1 className="font-display text-[20px] font-extrabold tracking-tight text-[var(--text-primary)]">
          Reset Password
        </h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          Enter the email linked to your ToolMate account. We will send you a
          password reset link.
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
                <div className="font-bold">Reset request received</div>
                <p className="mt-0.5 leading-snug text-[var(--text-primary)]">
                  If an account exists for{" "}
                  <span className="font-semibold">{sentEmail}</span>, check your
                  inbox for reset instructions.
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
                <span>{errorMsg}</span>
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
                  ? "Sending..."
                  : cooldown > 0
                    ? `Resend link in ${cooldown}s`
                    : "Resend Reset Link"}
              </span>
            </button>

            <Link
              href="/"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--bg-header)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                Email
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
                  placeholder="you@example.com"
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
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Send Reset Link"}
            </button>
          </form>
        )}
      </section>

      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          Remembered your password?{" "}
          <Link
            href="/"
            className="font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
          >
            Sign In
          </Link>
        </p>
        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          Support: help@toolmate.id
        </p>
      </div>
    </div>
  );
}
