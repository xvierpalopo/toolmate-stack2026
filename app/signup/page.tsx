"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronLeft, ShieldCheck, Wrench } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { HandyMascot } from "@/components/HandyMascot";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  PrivacyEthicsModal,
  type PrivacyEthicsTab,
} from "@/components/PrivacyEthicsModal";
import type { UserRole } from "@/types/database";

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
  const [phone, setPhone] = useState("+62 812-3456-7890");
  const [specialty, setSpecialty] = useState("AC Specialist");
  const [password, setPassword] = useState("secret-pass");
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreedTerms) {
      setConsentError(
        "Please agree to ToolMate's Terms of Service and Privacy & Data Ethics Policy to continue."
      );
      return;
    }
    setConsentError(null);
    recordConsent();
    if (role === "technician") {
      updateTechnicianProfile({ fullName, email, phone, specialty });
      setActiveRole("technician");
      router.push("/tech/jobs");
    } else {
      updateHomeownerProfile({ fullName, email, phone });
      setActiveRole("homeowner");
      router.push("/home");
    }
  }

  return (
    <div className="flex flex-1 flex-col bg-[#F6F6F6]">
      {/* Solid Dark Cocoa Header */}
      <section className="flex flex-col justify-between bg-[#302421] px-6 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8 text-white">
        <div>
          <div className="flex items-center justify-between">
            <Link
              href="/"
              aria-label="Back to log in"
              className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-white/15 bg-white/10 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-white/15"
            >
              <ChevronLeft size={16} strokeWidth={1.75} />
              <span>Log In</span>
            </Link>
            <LogoLockup variant="dark" size="sm" />
          </div>

          <div className="mt-6 flex items-center gap-3.5">
            <HandyMascot pose="happy" size={76} className="shrink-0" />
            <div className="text-left">
              <h1 className="font-display text-[22px] font-extrabold text-white">
                Create your account
              </h1>
              <p className="mt-1 text-[13px] leading-[1.45] text-white/80">
                Join ToolMate in Depok for safe home repairs or join our
                KTP-verified technician network.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Sign Up Form */}
      <section className="flex flex-1 flex-col justify-center px-5 py-6">
        <div className="w-full">
          <div className="rounded-xl border border-[#E6E1DE] bg-white p-5 text-left">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRoleToggle("homeowner")}
                className={`flex h-10 items-center justify-center rounded-xl border text-center text-[12.5px] font-bold transition-colors ${
                  role === "homeowner"
                    ? "border-[#302421] bg-[#302421] text-white"
                    : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                }`}
              >
                Homeowner
              </button>
              <button
                type="button"
                onClick={() => handleRoleToggle("technician")}
                className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-center text-[12.5px] font-bold transition-colors ${
                  role === "technician"
                    ? "border-[#302421] bg-[#302421] text-white"
                    : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                }`}
              >
                <Wrench size={13} strokeWidth={1.75} />
                <span>Technician</span>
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
                <input
                  id="signup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label
                    htmlFor="signup-email"
                    className="block text-[12px] font-bold text-[#302421]"
                  >
                    Email
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="signup-phone"
                    className="block text-[12px] font-bold text-[#302421]"
                  >
                    WhatsApp Number
                  </label>
                  <input
                    id="signup-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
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
                  <input
                    id="signup-specialty"
                    type="text"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="mt-1 h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-[12px] font-bold text-[#302421]"
                >
                  Password
                </label>
                <input
                  id="signup-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
                />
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
                    className="flex items-start gap-1.5 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] px-2.5 py-2 text-[11.5px] font-semibold text-[#B91C1C]"
                  >
                    <AlertCircle size={13} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                    <span>{consentError}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="mt-1 flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                Create Account
              </button>
            </form>

            <p className="mt-3 text-center text-[12.5px] text-[#6B625E]">
              Already have an account?{" "}
              <Link
                href="/"
                className="font-bold text-[#E63E32] underline-offset-2 hover:underline"
              >
                Log In
              </Link>
            </p>
          </div>
        </div>
      </section>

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
