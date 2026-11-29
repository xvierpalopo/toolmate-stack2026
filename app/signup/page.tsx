"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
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
import type { UserRole } from "@/types/database";

function GoogleIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.85z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

export default function SignUpPage() {
  const router = useRouter();
  const {
    setActiveRole,
    updateHomeownerProfile,
    updateTechnicianProfile,
    recordConsent,
  } = useDemoApp();

  const [role, setRole] = useState<UserRole>("homeowner");
  const [fullName, setFullName] = useState("Rani");
  const [email, setEmail] = useState("rani@toolmate.id");
  const [specialty, setSpecialty] = useState("AC Specialist");
  const [password, setPassword] = useState("secret-pass");
  const [showPw, setShowPw] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [ethicsOpen, setEthicsOpen] = useState(false);
  const [ethicsTab, setEthicsTab] = useState<PrivacyEthicsTab>("privacy");

  function handleRoleToggle(nextRole: UserRole) {
    setRole(nextRole);
    if (nextRole === "technician") {
      setFullName("Pak Budi");
      setEmail("budi@toolmate.id");
    } else {
      setFullName("Rani");
      setEmail("rani@toolmate.id");
    }
  }

  function completeRegistration() {
    recordConsent();
    if (role === "technician") {
      updateTechnicianProfile({ fullName, email, specialty });
      setActiveRole("technician");
      router.push("/tech/jobs");
    } else {
      updateHomeownerProfile({ fullName, email });
      setActiveRole("homeowner");
      router.push("/home");
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreedTerms) {
      setConsentError(
        "Please agree to ToolMate's Terms of Service and Privacy & Data Ethics Policy to continue."
      );
      return;
    }
    setConsentError(null);
    completeRegistration();
  }

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#F6F6F6]">
      {/* Compact Dark Cocoa Header */}
      <header className="bg-[#302421] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-10 text-white">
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
      <section className="relative z-10 mx-4 -mt-5 rounded-2xl border border-[#E6E1DE] bg-white p-5 text-left">
        <h1 className="font-display text-[20px] font-extrabold tracking-tight text-[#302421]">
          Create Account
        </h1>
        <p className="mt-1 text-[12.5px] text-[#6B625E]">
          Join ToolMate for verified home repairs.
        </p>

        {/* Segmented Role Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-1">
          <button
            type="button"
            onClick={() => handleRoleToggle("homeowner")}
            className={`flex h-10 items-center justify-center rounded-xl text-center text-[12.5px] font-bold transition-colors ${
              role === "homeowner"
                ? "bg-[#302421] text-white"
                : "text-[#6B625E] hover:text-[#302421]"
            }`}
          >
            Homeowner
          </button>
          <button
            type="button"
            onClick={() => handleRoleToggle("technician")}
            className={`flex h-10 items-center justify-center rounded-xl text-center text-[12.5px] font-bold transition-colors ${
              role === "technician"
                ? "bg-[#302421] text-white"
                : "text-[#6B625E] hover:text-[#302421]"
            }`}
          >
            Technician
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="signup-name"
              className="block text-[12px] font-bold text-[#302421]"
            >
              Full Name
            </label>
            <div className="relative mt-1">
              <User
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6B625E]"
              />
              <input
                id="signup-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-3.5 pl-10 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-[12px] font-bold text-[#302421]"
            >
              Email
            </label>
            <div className="relative mt-1">
              <Mail
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6B625E]"
              />
              <input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-3.5 pl-10 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {role === "technician" && (
            <div>
              <label
                htmlFor="signup-specialty"
                className="block text-[12px] font-bold text-[#302421]"
              >
                Trade Specialty
              </label>
              <div className="relative mt-1">
                <Wrench
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6B625E]"
                />
                <input
                  id="signup-specialty"
                  type="text"
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-3.5 pl-10 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="signup-password"
              className="block text-[12px] font-bold text-[#302421]"
            >
              Password
            </label>
            <div className="relative mt-1">
              <Lock
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6B625E]"
              />
              <input
                id="signup-password"
                type={showPw ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-11 pl-10 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
                className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-xl text-[#6B625E] hover:bg-[#FAF8F7]"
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
          <div className="space-y-2 rounded-xl border border-[#E6E1DE] bg-[#FAF8F7] p-3">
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
                  if (e.target.checked) setConsentError(null);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#E6E1DE] accent-[#E63E32]"
              />
              <span className="text-[12px] leading-[1.45] text-[#302421]">
                I agree to ToolMate&apos;s{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setEthicsTab("terms");
                    setEthicsOpen(true);
                  }}
                  className="font-bold text-[#E63E32] underline underline-offset-2"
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
                  className="font-bold text-[#E63E32] underline underline-offset-2"
                >
                  Privacy &amp; Data Ethics Policy
                </button>
                .
              </span>
            </label>

            <div className="flex items-start gap-1.5 text-[11px] leading-[1.4] text-[#6B625E]">
              <ShieldCheck
                size={13}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-[#15803D]"
              />
              <span>
                Your exact address stays hidden until a verified technician
                accepts your order.
              </span>
            </div>

            {consentError && (
              <div
                role="alert"
                className="flex items-start gap-1.5 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-2.5 py-2 text-[11.5px] font-semibold text-[#B91C1C]"
              >
                <AlertCircle
                  size={13}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                />
                <span>{consentError}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Create Account
          </button>
        </form>

        {/* Divider */}
        <div className="my-4 flex items-center gap-3 text-center">
          <div className="h-px flex-1 bg-[#EFECE9]" />
          <span className="text-[11.5px] font-semibold text-[#6B625E]">or</span>
          <div className="h-px flex-1 bg-[#EFECE9]" />
        </div>

        <button
          type="button"
          onClick={completeRegistration}
          className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#E6E1DE] bg-white px-4 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>
      </section>

      {/* Bottom Links */}
      <div className="mt-auto space-y-1.5 px-4 pt-5 pb-8 text-center">
        <p className="text-[12.5px] text-[#6B625E]">
          Already have an account?{" "}
          <Link
            href="/"
            className="font-bold text-[#E63E32] underline-offset-2 hover:underline"
          >
            Sign In
          </Link>
        </p>
        <p className="text-[11.5px] font-medium text-[#6B625E]">
          Support: help@toolmate.id
        </p>
      </div>

      <PrivacyEthicsModal
        open={ethicsOpen}
        defaultTab={ethicsTab}
        showAcceptAction
        onAccept={() => {
          setAgreedTerms(true);
          setConsentError(null);
        }}
        onClose={() => setEthicsOpen(false)}
      />
    </div>
  );
}
