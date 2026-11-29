"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { useDemoApp } from "@/components/DemoAppProvider";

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

export default function LoginPage() {
  const router = useRouter();
  const { setActiveRole, consentAt, recordConsent } = useDemoApp();
  const [email, setEmail] = useState("rani.demo@toolmate.id");
  const [password, setPassword] = useState("demo-password");
  const [showPw, setShowPw] = useState(false);

  function enterHomeownerSession() {
    if (!consentAt) recordConsent();
    setActiveRole("homeowner");
    router.push("/home");
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    enterHomeownerSession();
  }

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#F6F6F6]">
      {/* Dark Cocoa Header */}
      <header className="bg-[#302421] px-5 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-12 text-white">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0 flex-1 text-left">
            <LogoLockup variant="dark" size="md" />
            <h1 className="mt-4 whitespace-pre-line font-display text-[22px] font-extrabold leading-[1.2] tracking-tight text-white">
              {"Verified Home\nRepairs, Made Simple."}
            </h1>
          </div>
          <img
            src="/mascot/handy-idle.png"
            alt="Handy mascot"
            width={110}
            height={110}
            className="h-[110px] w-[110px] shrink-0 object-contain select-none"
          />
        </div>
      </header>

      {/* Overlapping White Form Card */}
      <section className="relative z-10 mx-4 -mt-6 rounded-2xl border border-[#E6E1DE] bg-white p-5 text-left">
        <h2 className="font-display text-[20px] font-extrabold tracking-tight text-[#302421]">
          Welcome back
        </h2>
        <p className="mt-1 text-[12.5px] text-[#6B625E]">
          Sign in to book verified home repair technicians.
        </p>

        <form onSubmit={handleLogin} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="login-email"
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
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-3.5 pl-10 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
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
                id="login-password"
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

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            Sign In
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
          onClick={enterHomeownerSession}
          className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#E6E1DE] bg-white px-4 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>
      </section>

      {/* Bottom Links & Try Instant Demo */}
      <div className="flex flex-1 flex-col justify-between gap-4 px-4 pt-5 pb-8">
        <div className="space-y-1.5 text-center">
          <p className="text-[12.5px] text-[#6B625E]">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-bold text-[#E63E32] underline-offset-2 hover:underline"
            >
              Sign Up
            </Link>
          </p>
          <p className="text-[11.5px] font-medium text-[#6B625E]">
            Support: help@toolmate.id
          </p>
        </div>

        <Link
          href="/demo"
          className="flex h-12 w-full items-center justify-center rounded-xl border border-[#302421] bg-white px-4 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          Try Instant Demo →
        </Link>
      </div>
    </div>
  );
}
