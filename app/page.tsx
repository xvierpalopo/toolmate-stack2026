"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldCheck } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { HandyMascot } from "@/components/HandyMascot";
import { useDemoApp } from "@/components/DemoAppProvider";

export default function LoginPage() {
  const router = useRouter();
  const { setActiveRole } = useDemoApp();
  const [email, setEmail] = useState("rani.demo@toolmate.id");
  const [password, setPassword] = useState("••••••••••");
  const [forgotNotice, setForgotNotice] = useState(false);

  function handleDemoSignIn() {
    setActiveRole("homeowner");
    router.push("/home");
  }

  return (
    <div className="flex flex-1 flex-col bg-[#FFF8F5] @3xl:items-center @3xl:justify-center @3xl:px-6 @3xl:py-10">
      <div className="flex flex-1 flex-col @3xl:flex-none @3xl:grid @3xl:w-full @3xl:max-w-4xl @3xl:grid-cols-2 @3xl:overflow-hidden @3xl:rounded-[28px] @3xl:border @3xl:border-[#EFE3DE] @3xl:bg-white @3xl:shadow-card">
        {/* Dark Cocoa Brand Panel */}
        <header className="relative h-[248px] w-full overflow-hidden rounded-b-[32px] bg-cocoa-glow px-6 pt-12 @3xl:flex @3xl:h-auto @3xl:flex-col @3xl:justify-between @3xl:rounded-none @3xl:p-9">
          <div className="relative z-10 flex items-start justify-between @3xl:flex-col @3xl:gap-6">
            <div className="max-w-[205px] @3xl:max-w-none">
              <LogoLockup variant="light" />
              <h1 className="mt-4 font-display text-[22px] font-bold leading-[1.2] text-white @3xl:text-[28px]">
                Verified Home Repairs, Made Simple.
              </h1>
              <p className="hidden @3xl:block mt-3 text-[13.5px] leading-relaxed text-[#D9CDC9]">
                Snap a photo for instant electrical safety checks, fair Depok price ranges, and Escrow-protected technician booking.
              </p>
            </div>
            <div className="-mr-2 -mt-2 @3xl:mx-auto @3xl:mt-2">
              <HandyMascot pose="idle" size={140} />
            </div>
          </div>

          <div className="hidden @3xl:flex items-center gap-2 rounded-[14px] border border-white/15 bg-white/10 px-3.5 py-2.5 text-[12px] font-semibold text-[#D9CDC9]">
            <ShieldCheck
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[#4ADE80]"
            />
            <span>KTP-verified Depok technicians • Escrow protected</span>
          </div>
        </header>

        {/* Form Panel */}
        <main className="relative z-20 -mt-11 flex flex-1 flex-col px-5 pb-6 @3xl:mt-0 @3xl:justify-center @3xl:p-9">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDemoSignIn();
            }}
            className="rounded-[24px] border border-[#EFE3DE] bg-white p-5 shadow-card @3xl:rounded-none @3xl:border-0 @3xl:p-0 @3xl:shadow-none"
          >
            <h2 className="font-display text-[20px] font-bold text-[#302421] @3xl:text-[24px]">
              Welcome back
            </h2>
            <p className="mt-1 text-[13px] text-[#7A6A65]">
              Sign in to book verified home repair technicians.
            </p>

            <label className="mt-4 flex h-[54px] items-center gap-3 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 focus-within:border-[#E63E32]">
              <Mail size={18} strokeWidth={1.75} className="shrink-0 text-[#7A6A65]" />
              <div className="flex-1 min-w-0">
                <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#7A6A65]">
                  Email
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-[14px] font-medium text-[#302421] focus:outline-none"
                />
              </div>
            </label>

            <label className="mt-2.5 flex h-[54px] items-center gap-3 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 focus-within:border-[#E63E32]">
              <Lock size={18} strokeWidth={1.75} className="shrink-0 text-[#7A6A65]" />
              <div className="flex-1 min-w-0">
                <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#7A6A65]">
                  Password
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-[14px] font-medium text-[#302421] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setForgotNotice((v) => !v)}
                className="text-[12px] font-semibold text-[#E63E32]"
              >
                Forgot?
              </button>
            </label>

            {forgotNotice && (
              <p className="mt-2 rounded-[10px] bg-[#FFF1EC] px-3 py-1.5 text-[11.5px] text-[#302421]">
                Demo accounts require no password reset—tap Sign In or Try Instant Demo below.
              </p>
            )}

            <button
              type="submit"
              className="mt-4 flex h-[50px] w-full items-center justify-center rounded-[14px] bg-[#E63E32] font-display text-[15px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
            >
              Sign In
            </button>

            <div className="my-3.5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#E5D6CF]" />
              <span className="text-[12px] font-medium text-[#7A6A65]">or</span>
              <span className="h-px flex-1 bg-[#E5D6CF]" />
            </div>

            <button
              type="button"
              onClick={handleDemoSignIn}
              className="flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[14px] border border-[#E3D6D1] bg-white font-display text-[14px] font-semibold text-[#302421] transition-colors hover:bg-[#FFF8F5]"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FFF1EC] text-[12px] font-bold text-[#E63E32]">
                G
              </span>
              <span>Continue with Google</span>
            </button>
          </form>

          <p className="mt-4 text-center text-[13px] text-[#7A6A65]">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-bold text-[#E63E32]">
              Sign Up
            </Link>
          </p>

          <div className="mt-auto pt-5 flex justify-center @3xl:mt-5 @3xl:pt-0">
            <Link
              href="/demo"
              className="inline-flex h-9 items-center rounded-full border border-[#EFE3DE] bg-white px-4 text-[13px] font-semibold text-[#302421] shadow-sm transition-colors hover:border-[#E63E32] hover:bg-[#FFF1EC]"
            >
              Try Instant Demo →
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
