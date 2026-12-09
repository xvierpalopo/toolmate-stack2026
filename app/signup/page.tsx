"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Wrench,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  PrivacyEthicsModal,
  type PrivacyEthicsTab,
} from "@/components/PrivacyEthicsModal";
import type { TradeCategory, UserRole } from "@/types/database";

const TECH_TRADE_OPTIONS: {
  id: TradeCategory;
  label: string;
  specialty: string;
}[] = [
  { id: "ac", label: "AC Repair", specialty: "AC Specialist" },
  { id: "plumbing", label: "Plumbing", specialty: "Plumbing Specialist" },
  { id: "electrical", label: "Electrical", specialty: "Electrical Specialist" },
];

const TECH_SERVICE_AREAS = [
  { value: "Margonda, Depok", label: "Depok" },
  { value: "Dago, Bandung", label: "Bandung (ITB / Dago)" },
  { value: "Kemang, Jakarta Selatan", label: "Jakarta Selatan" },
  { value: "Pajajaran, Bogor", label: "Bogor" },
  { value: "Bintaro, Tangerang", label: "Tangerang" },
  { value: "Galaxy, Bekasi", label: "Bekasi" },
  { value: "Solokpandan, Cianjur", label: "Cianjur" },
];

export default function SignUpPage() {
  const router = useRouter();
  const { signUpWithPassword, authLoading, recordConsent } = useDemoApp();

  const [role, setRole] = useState<UserRole>("homeowner");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [tradeCategory, setTradeCategory] = useState<TradeCategory>("ac");
  const [serviceArea, setServiceArea] = useState("Margonda, Depok");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmEmailNotice, setConfirmEmailNotice] = useState<string | null>(
    null
  );
  const [ethicsOpen, setEthicsOpen] = useState(false);
  const [ethicsTab, setEthicsTab] = useState<PrivacyEthicsTab>("privacy");

  function handleRoleToggle(nextRole: UserRole) {
    setRole(nextRole);
    setFormError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading) return;

    if (!agreedTerms) {
      setFormError(
        "Please agree to ToolMate's Terms of Service and Privacy Policy to continue."
      );
      return;
    }

    setFormError(null);
    setConfirmEmailNotice(null);
    const consentIso = new Date().toISOString();
    recordConsent(consentIso);

    const selectedTrade =
      TECH_TRADE_OPTIONS.find((opt) => opt.id === tradeCategory) ||
      TECH_TRADE_OPTIONS[0];

    const res = await signUpWithPassword({
      fullName,
      email,
      password,
      role,
      specialty: role === "technician" ? selectedTrade.specialty : undefined,
      tradeCategory: role === "technician" ? selectedTrade.id : undefined,
      serviceArea: role === "technician" ? serviceArea : undefined,
      agreedTerms,
      consentAt: consentIso,
    });

    if (!res.ok || !res.data) {
      setFormError(res.error || "Unable to create account.");
      return;
    }

    if (res.data.needsEmailConfirmation) {
      setConfirmEmailNotice(
        "Account created. Check your email to confirm your address, then sign in."
      );
      return;
    }

    router.push(role === "technician" ? "/tech/jobs" : "/home");
  }

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[var(--bg-canvas)]">
      {/* Compact Dark Cocoa Header */}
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

      {/* Overlapping White Form Card */}
      <section className="relative z-10 mx-4 -mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-left">
        <h1 className="font-display text-[20px] font-extrabold tracking-tight text-[var(--text-primary)]">
          Create Account
        </h1>
        <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
          Join ToolMate for verified home repairs.
        </p>

        {/* Segmented Role Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
          <button
            type="button"
            onClick={() => handleRoleToggle("homeowner")}
            className={`flex h-10 items-center justify-center rounded-xl text-center text-[12.5px] font-bold transition-colors ${
              role === "homeowner"
                ? "bg-[var(--bg-header)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Homeowner
          </button>
          <button
            type="button"
            onClick={() => handleRoleToggle("technician")}
            className={`flex h-10 items-center justify-center rounded-xl text-center text-[12.5px] font-bold transition-colors ${
              role === "technician"
                ? "bg-[var(--bg-header)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Technician
          </button>
        </div>

        {confirmEmailNotice ? (
          <div className="mt-4 space-y-3.5">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-[12.5px] text-[var(--success-fg)]"
            >
              <CheckCircle2
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
              />
              <span className="leading-snug font-semibold">
                {confirmEmailNotice}
              </span>
            </div>
            <Link
              href="/"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white"
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="signup-name"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                Full Name
              </label>
              <div className="relative mt-1">
                <User
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  id="signup-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder={role === "technician" ? "Pak Budi" : "Rani Putri"}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-email"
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
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pr-3.5 pl-10 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>
            </div>

            {role === "technician" && (
              <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                <div>
                  <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
                    <Wrench size={14} strokeWidth={1.85} className="text-[var(--accent-primary)]" />
                    <span>Trade Category</span>
                  </span>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {TECH_TRADE_OPTIONS.map((opt) => {
                      const active = tradeCategory === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTradeCategory(opt.id)}
                          className={`flex h-9 items-center justify-center rounded-lg border px-2 text-[11.5px] font-bold transition-colors ${
                            active
                              ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[12px] font-bold text-[var(--text-primary)]">
                    Service Area
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
                    Jabodetabek, Bandung &amp; Cianjur
                  </span>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {TECH_SERVICE_AREAS.map((area) => {
                      const active = serviceArea === area.value;
                      return (
                        <button
                          key={area.value}
                          type="button"
                          onClick={() => setServiceArea(area.value)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? "border-[var(--bg-header)] bg-[var(--bg-header)] text-white"
                              : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {area.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="signup-password"
                className="block text-[12px] font-bold text-[var(--text-primary)]"
              >
                Password
              </label>
              <div className="relative mt-1">
                <Lock
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <input
                  id="signup-password"
                  type={showPw ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError(null);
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
            </div>

            {/* Mandatory Terms & Data Ethics Consent */}
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
              <label
                htmlFor="signup-consent-checkbox"
                className="flex cursor-pointer items-start gap-2.5 text-left"
              >
                <input
                  id="signup-consent-checkbox"
                  type="checkbox"
                  checked={agreedTerms}
                  onChange={(e) => {
                    setAgreedTerms(e.target.checked);
                    if (e.target.checked) setFormError(null);
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-subtle)] accent-[#E63E32]"
                />
                <span className="text-[12px] leading-[1.45] text-[var(--text-primary)]">
                  I agree to ToolMate&apos;s{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setEthicsTab("terms");
                      setEthicsOpen(true);
                    }}
                    className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                  >
                    Terms of Service
                  </button>{" "}
                  and{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setEthicsTab("privacy");
                      setEthicsOpen(true);
                    }}
                    className="font-bold text-[var(--accent-primary)] underline underline-offset-2"
                  >
                    Privacy &amp; Data Ethics Policy
                  </button>
                  .
                </span>
              </label>

              <div className="flex items-start gap-1.5 text-[11px] leading-[1.4] text-[var(--text-secondary)]">
                <ShieldCheck
                  size={13}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-[var(--success-fg)]"
                />
                <span>
                  Your exact address stays hidden until a verified technician
                  accepts your order.
                </span>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-1.5 rounded-xl border border-[#B91C1C]/30 bg-[var(--danger-bg)] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--danger-fg)]"
                >
                  <AlertCircle
                    size={13}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0"
                  />
                  <span>{formError}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              {authLoading ? "Creating Account..." : "Create Account"}
            </button>
          </form>
        )}
      </section>

      {/* Bottom Links */}
      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          Already have an account?{" "}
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

      <PrivacyEthicsModal
        open={ethicsOpen}
        defaultTab={ethicsTab}
        showAcceptAction
        onAccept={() => {
          setAgreedTerms(true);
          setFormError(null);
        }}
        onClose={() => setEthicsOpen(false)}
      />
    </div>
  );
}
