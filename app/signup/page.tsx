"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Lock, Mail, User } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { HandyMascot } from "@/components/HandyMascot";
import { useDemoApp } from "@/components/DemoAppProvider";
import type { UserRole } from "@/types/database";

export default function SignUpPage() {
  const router = useRouter();
  const { setActiveRole } = useDemoApp();
  const [role, setRole] = useState<UserRole>("homeowner");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  function handleCreate() {
    setActiveRole(role);
    router.push(role === "technician" ? "/tech/jobs" : "/home");
  }

  return (
    <div className="flex flex-1 flex-col bg-[#FFF8F5] @3xl:items-center @3xl:justify-center @3xl:px-6 @3xl:py-10">
      <div className="flex flex-1 flex-col @3xl:flex-none @3xl:grid @3xl:w-full @3xl:max-w-4xl @3xl:grid-cols-2 @3xl:overflow-hidden @3xl:rounded-[28px] @3xl:border @3xl:border-[#EFE3DE] @3xl:bg-white @3xl:shadow-card">
        {/* Hero / Brand Panel */}
        <header className="relative h-[168px] w-full rounded-b-[28px] bg-cocoa-glow px-5 pt-12 @3xl:flex @3xl:h-auto @3xl:flex-col @3xl:justify-between @3xl:rounded-none @3xl:p-9">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              aria-label="Back to login"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white"
            >
              <ChevronLeft size={18} strokeWidth={1.75} />
            </Link>
            <LogoLockup variant="light" />
            <div className="w-10" />
          </div>

          <div className="hidden @3xl:block">
            <h2 className="font-display text-[26px] font-extrabold leading-tight text-white">
              Join Depok&apos;s Trusted Home Repair Network
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#D9CDC9]">
              Every technician passes KTP verification, skill screening, and closed-loop verified customer reviews.
            </p>
            <div className="mt-6 flex justify-center">
              <HandyMascot pose="thumbsup" size={140} />
            </div>
          </div>

          <p className="hidden @3xl:block text-[12px] text-[#D9CDC9]">
            Protected by ToolMate Escrow
          </p>
        </header>

        <main className="relative z-10 -mt-10 flex flex-1 flex-col px-5 pb-6 @3xl:mt-0 @3xl:justify-center @3xl:p-9">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreate();
            }}
            className="rounded-[24px] border border-[#EFE3DE] bg-white p-5 shadow-card @3xl:rounded-none @3xl:border-0 @3xl:p-0 @3xl:shadow-none"
          >
            <h1 className="font-display text-[20px] font-bold text-[#302421] @3xl:text-[24px]">
              Create Account
            </h1>
            <p className="mt-1 text-[13px] text-[#7A6A65]">
              Join ToolMate for verified home repairs.
            </p>

            <div className="mt-3.5 grid h-11 grid-cols-2 gap-1 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] p-1">
              {(["homeowner", "technician"] as const).map((r) => {
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`rounded-[10px] text-[13px] font-bold transition-colors ${
                      active
                        ? "border border-[#E63E32] bg-[#FFD5CF] text-[#E63E32]"
                        : "text-[#7A6A65]"
                    }`}
                  >
                    {r === "homeowner" ? "Homeowner" : "Technician"}
                  </button>
                );
              })}
            </div>

            <label className="mt-3 flex h-[52px] items-center gap-3 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 focus-within:border-[#E63E32]">
              <User size={18} strokeWidth={1.75} className="shrink-0 text-[#7A6A65]" />
              <div className="flex-1 min-w-0">
                <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#7A6A65]">
                  Full Name
                </span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full bg-transparent text-[13.5px] text-[#302421] placeholder:text-[#A8978F] focus:outline-none"
                />
              </div>
            </label>

            <label className="mt-2.5 flex h-[52px] items-center gap-3 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 focus-within:border-[#E63E32]">
              <Mail size={18} strokeWidth={1.75} className="shrink-0 text-[#7A6A65]" />
              <div className="flex-1 min-w-0">
                <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#7A6A65]">
                  Email
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-transparent text-[13.5px] text-[#302421] placeholder:text-[#A8978F] focus:outline-none"
                />
              </div>
            </label>

            <label className="mt-2.5 flex h-[52px] items-center gap-3 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 focus-within:border-[#E63E32]">
              <Lock size={18} strokeWidth={1.75} className="shrink-0 text-[#7A6A65]" />
              <div className="flex-1 min-w-0">
                <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#7A6A65]">
                  Password
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full bg-transparent text-[13.5px] text-[#302421] placeholder:text-[#A8978F] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-[12px] font-semibold text-[#E63E32]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </label>

            <button
              type="submit"
              className="mt-3.5 flex h-[50px] w-full items-center justify-center rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
            >
              Create Account
            </button>

            <div className="my-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#E5D6CF]" />
              <span className="text-[12px] font-medium text-[#7A6A65]">or</span>
              <span className="h-px flex-1 bg-[#E5D6CF]" />
            </div>

            <button
              type="button"
              onClick={handleCreate}
              className="flex h-[48px] w-full items-center justify-center gap-2.5 rounded-[14px] border border-[#E3D6D1] bg-white font-display text-[14px] font-semibold text-[#302421]"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FFF1EC] text-[12px] font-bold text-[#E63E32]">
                G
              </span>
              <span>Continue with Google</span>
            </button>
          </form>

          <p className="mt-3.5 text-center text-[13px] text-[#7A6A65]">
            Already have an account?{" "}
            <Link href="/" className="font-bold text-[#E63E32]">
              Sign In
            </Link>
          </p>

          <p className="mt-auto pt-4 text-center text-[11px] leading-relaxed text-[#A8968F] @3xl:mt-4">
            By creating an account, you agree to ToolMate&apos;s Terms of Service and Privacy Policy.
          </p>
        </main>
      </div>
    </div>
  );
}
