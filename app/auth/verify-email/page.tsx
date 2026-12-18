"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  MailCheck,
  RotateCw,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { ToolParadeLoader } from "@/components/ToolParadeLoader";
import { useDemoApp } from "@/components/DemoAppProvider";
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import { resolveText } from "@/lib/demoLocalization";
import {
  OTP_LENGTH,
  clearPendingVerification,
  isValidEmail,
  normalizeEmail,
  normalizeOtpInput,
  readPendingVerification,
  savePendingVerification,
} from "@/lib/auth";

const RESEND_COOLDOWN_SECONDS = 60;

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { verifySignupOtp, resendSignupOtp, authLoading } = useDemoApp();
  const { t, tr, locale } = useLanguage();

  const queryEmail = normalizeEmail(searchParams.get("email") || "");
  const shouldAutoResend = searchParams.get("resend") === "1";

  const [storedEmail, setStoredEmail] = useState<string>("");
  const email = isValidEmail(queryEmail) ? queryEmail : storedEmail;
  const [digits, setDigits] = useState<string[]>(() =>
    Array.from({ length: OTP_LENGTH }, () => "")
  );
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );
  const [statusMsg, setStatusMsg] = useState<BilingualText | null>(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const autoResentRef = useRef(false);

  // Sync query email into sessionStorage, or hydrate fallback email on reload
  useEffect(() => {
    let cancelled = false;
    const pending = readPendingVerification();
    if (isValidEmail(queryEmail)) {
      if (!pending || pending.email !== queryEmail) {
        savePendingVerification({ ...(pending ?? {}), email: queryEmail });
      }
      return;
    }
    if (pending?.email && isValidEmail(pending.email)) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setStoredEmail(pending.email);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [queryEmail]);

  // Cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = useCallback(
    async (targetEmail: string) => {
      if (!isValidEmail(targetEmail) || resending) return;
      setResending(true);
      setErrorMsg(null);
      setStatusMsg(null);
      const res = await resendSignupOtp(targetEmail);
      setResending(false);
      if (!res.ok) {
        setErrorMsg(
          res.error ||
            bi(
              "Unable to send a new code right now. Please try again.",
              "Kode baru belum bisa dikirim sekarang. Silakan coba lagi."
            )
        );
        return;
      }
      setStatusMsg(
        bi(
          "A fresh 6-digit verification code has been sent.",
          "Kode verifikasi 6 digit yang baru sudah dikirim."
        )
      );
      setCooldown(RESEND_COOLDOWN_SECONDS);
    },
    [resendSignupOtp, resending]
  );

  // Auto-resend once when redirected from Sign In ("Verify email now")
  useEffect(() => {
    if (!shouldAutoResend || autoResentRef.current || !isValidEmail(email)) {
      return;
    }
    autoResentRef.current = true;
    const timer = window.setTimeout(() => {
      void handleResend(email);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [shouldAutoResend, email, handleResend]);

  // Focus first OTP input on mount when email is ready
  useEffect(() => {
    if (isValidEmail(email)) {
      inputRefs.current[0]?.focus();
    }
  }, [email]);

  const codeValue = digits.join("");
  const isComplete = codeValue.length === OTP_LENGTH;

  function applyPastedOrMultiDigit(raw: string, startIndex: number) {
    const cleaned = normalizeOtpInput(raw);
    if (!cleaned) return;

    setDigits((prev) => {
      const next = [...prev];
      const baseIndex = cleaned.length >= OTP_LENGTH ? 0 : startIndex;
      for (let i = 0; i < cleaned.length && baseIndex + i < OTP_LENGTH; i += 1) {
        next[baseIndex + i] = cleaned[i];
      }
      return next;
    });

    setErrorMsg(null);
    const focusIdx =
      cleaned.length >= OTP_LENGTH
        ? OTP_LENGTH - 1
        : Math.min(OTP_LENGTH - 1, startIndex + cleaned.length);
    inputRefs.current[focusIdx]?.focus();
  }

  function handleDigitChange(index: number, raw: string) {
    if (errorMsg) setErrorMsg(null);
    const cleaned = normalizeOtpInput(raw);

    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      applyPastedOrMultiDigit(cleaned, index);
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (e.key === "Backspace") {
      if (digits[index]) {
        e.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
        return;
      }
      if (index > 0) {
        e.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = "";
          return next;
        });
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(index: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text");
    const cleaned = normalizeOtpInput(pasted);
    if (!cleaned) return;
    e.preventDefault();
    applyPastedOrMultiDigit(cleaned, index);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading) return;

    if (!isValidEmail(email)) {
      setErrorMsg(
        bi(
          "No email address found. Go back to sign up again.",
          "Alamat email tidak ditemukan. Silakan kembali ke halaman daftar."
        )
      );
      return;
    }
    if (!isComplete) {
      setErrorMsg(
        bi(
          "Enter all 6 digits from your verification email.",
          "Masukkan 6 digit kode dari email verifikasi."
        )
      );
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);

    const res = await verifySignupOtp({ email, token: codeValue });
    if (!res.ok || !res.data) {
      setErrorMsg(
        res.error ||
          bi(
            "That code is incorrect or expired. Check your email or request a new code.",
            "Kode salah atau sudah kedaluwarsa. Cek email Anda atau minta kode baru."
          )
      );
      return;
    }

    router.push(res.data.role === "technician" ? "/tech/jobs" : "/home");
  }

  return (
    <div
      data-i18n-native="true"
      className="flex min-h-dvh flex-1 flex-col bg-[var(--bg-canvas)]"
    >
      {/* Compact Dark Cocoa Header */}
      <header className="bg-[var(--bg-header)] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-10 text-white">
        <div className="relative flex min-h-[40px] items-center justify-center">
          <Link
            href="/signup"
            aria-label={tr("Back to sign up", "Kembali ke halaman daftar")}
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

      {/* Overlapping Verification Card */}
      <section className="relative z-10 mx-4 -mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
            <MailCheck size={19} strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-[20px] font-extrabold leading-tight tracking-tight text-[var(--text-primary)]">
              {tr("Verify Your Email", "Verifikasi Email Anda")}
            </h1>
            <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
              {tr(
                "Check your inbox or spam folder",
                "Cek kotak masuk atau folder spam"
              )}
            </p>
          </div>
        </div>

        {isValidEmail(email) ? (
          <>
            <p className="mt-3.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {tr("We sent a 6-digit code to", "Kami mengirim kode 6 digit ke")}{" "}
              <span className="break-all font-bold text-[var(--text-primary)]">
                {email}
              </span>
              .
            </p>

            <form onSubmit={handleVerify} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="otp-digit-0"
                  className="block text-[12px] font-bold text-[var(--text-primary)]"
                >
                  {tr("Verification Code", "Kode Verifikasi")}
                </label>
                <div
                  className="mt-2 grid grid-cols-6 gap-2"
                  role="group"
                  aria-label={tr(
                    "6-digit verification code",
                    "Kode verifikasi 6 digit"
                  )}
                >
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      id={`otp-digit-${idx}`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      aria-label={tr(
                        `Digit ${idx + 1} of ${OTP_LENGTH}`,
                        `Digit ${idx + 1} dari ${OTP_LENGTH}`
                      )}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      onPaste={(e) => handlePaste(idx, e)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-center font-display text-[19px] font-extrabold text-[var(--text-primary)] transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                    />
                  ))}
                </div>
                <p className="mt-2 text-[11.5px] text-[var(--text-secondary)]">
                  {tr(
                    "You can type or paste all 6 digits at once.",
                    "Anda bisa mengetik atau menempel 6 digit sekaligus."
                  )}
                </p>
              </div>

              {statusMsg && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2.5 text-[12px] font-semibold text-[var(--success-fg)]"
                >
                  <CheckCircle2
                    size={15}
                    strokeWidth={1.85}
                    className="mt-0.5 shrink-0"
                  />
                  <span>{resolveText(locale, statusMsg)}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#B91C1C]/30 bg-[var(--danger-bg)] px-3 py-2.5 text-[12px] font-semibold text-[var(--danger-fg)]"
                >
                  <AlertCircle
                    size={15}
                    strokeWidth={1.85}
                    className="mt-0.5 shrink-0"
                  />
                  <span>{resolveText(locale, errorMsg)}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading || !isComplete}
                className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-55"
              >
                {authLoading
                  ? tr("Verifying...", "Memverifikasi...")
                  : tr("Verify & Continue", "Verifikasi & Lanjut")}
              </button>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={resending || cooldown > 0}
                  onClick={() => void handleResend(email)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
                >
                  <RotateCw
                    size={13}
                    strokeWidth={1.85}
                    className={resending ? "animate-spin shrink-0" : "shrink-0"}
                  />
                  <span className="truncate">
                    {resending
                      ? tr("Sending...", "Mengirim...")
                      : cooldown > 0
                        ? tr(`Resend (${cooldown}s)`, `Kirim ulang (${cooldown} dtk)`)
                        : tr("Resend Code", "Kirim Ulang Kode")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    clearPendingVerification();
                    router.push("/signup");
                  }}
                  className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  {tr("Change email", "Ganti email")}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="mt-4 space-y-3.5">
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#B91C1C]/30 bg-[var(--danger-bg)] px-3 py-2.5 text-[12px] font-semibold text-[var(--danger-fg)]"
            >
              <AlertCircle
                size={15}
                strokeWidth={1.85}
                className="mt-0.5 shrink-0"
              />
              <span>
                {tr(
                  "We could not find an email to verify. Start again from Sign Up or Sign In.",
                  "Kami tidak menemukan email untuk diverifikasi. Mulai lagi dari halaman Daftar atau Masuk."
                )}
              </span>
            </div>
            <Link
              href="/signup"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white"
            >
              {tr("Go to Sign Up", "Ke Halaman Daftar")}
            </Link>
          </div>
        )}
      </section>

      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          {tr("Already verified?", "Sudah terverifikasi?")}{" "}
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

function VerifyEmailFallback() {
  const { tr } = useLanguage();
  return (
    <div
      data-i18n-native="true"
      className="flex min-h-dvh flex-1 items-center justify-center bg-[var(--bg-canvas)] px-5"
    >
      <ToolParadeLoader
        size="sm"
        label={tr("Loading verification...", "Memuat verifikasi...")}
      />
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerifyEmailFallback />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
