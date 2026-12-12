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
import { isValidUserRole } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import type { UserRole } from "@/types/database";

type RecoveryPhase = "checking" | "ready" | "invalid" | "success";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<RecoveryPhase>("checking");
  const [invalidReason, setInvalidReason] = useState<string>(
    "This password reset link is invalid or has expired. Request a new link to continue."
  );

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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
              "Your password reset link has expired or was already used. Request a new link below."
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
              "Your password reset link has expired or could not be verified. Request a new link below."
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
              "Your recovery session has expired. Request a fresh password reset link below."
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
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMsg(error.message || "Unable to update password right now.");
        return;
      }
      const nextRole = await resolveRoleFromSession(data?.user ?? null);
      setResolvedRole(nextRole);
      setPhase("success");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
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
          Set New Password
        </h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          Choose a strong password for your ToolMate account.
        </p>

        {phase === "checking" && (
          <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <ToolParadeLoader size="sm" label="Verifying your reset link..." />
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
                <div className="font-bold">Reset link expired or invalid</div>
                <p className="mt-0.5 leading-snug text-[var(--text-primary)]">
                  {invalidReason}
                </p>
              </div>
            </div>

            <Link
              href="/auth/forgot-password"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95"
            >
              Request New Reset Link
            </Link>

            <Link
              href="/"
              className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Back to Sign In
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
                <div className="font-bold">Password updated</div>
                <p className="mt-0.5 leading-snug text-[var(--text-primary)]">
                  Your password has been saved. You can continue straight into
                  ToolMate or sign in again.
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
                ? "Continue to Dashboard"
                : "Continue to Home"}
            </button>

            <Link
              href="/"
              className="flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-center text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Back to Sign In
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
                New Password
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
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-11 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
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
                <span>Minimum 8 characters</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                Confirm New Password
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
                  placeholder="Re-enter your new password"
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
                      ? "Hide confirm password"
                      : "Show confirm password"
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
                    ? "Passwords match"
                    : "Passwords do not match"}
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
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !hasMinLength || !passwordsMatch}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              {submitting ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        )}
      </section>

      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
          Support: help@toolmate.id
        </p>
      </div>
    </div>
  );
}
