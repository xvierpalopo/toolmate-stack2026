"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { useDemoApp } from "@/components/DemoAppProvider";

export default function LoginPage() {
  const router = useRouter();
  const { signInWithPassword, authLoading } = useDemoApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading) return;
    setErrorMsg(null);
    const res = await signInWithPassword({ email, password });
    if (!res.ok || !res.data) {
      setErrorMsg(res.error || "Invalid email or password.");
      return;
    }
    router.push(res.data.role === "technician" ? "/tech/jobs" : "/home");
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
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-3.5 pl-10 text-[13.5px] text-[#302421] placeholder:text-[#9C928E] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-[12px] font-bold text-[#302421]"
              >
                Password
              </label>
              <Link
                href="/auth/forgot-password"
                className="text-[11.5px] font-bold text-[#E63E32] underline-offset-2 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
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
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-11 pl-10 text-[13.5px] text-[#302421] placeholder:text-[#9C928E] focus:border-[#E63E32] focus:bg-white focus:outline-none"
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

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-1.5 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-3 py-2 text-[12px] font-semibold text-[#B91C1C]"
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
            disabled={authLoading}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
          >
            {authLoading ? "Signing In..." : "Sign In"}
          </button>
        </form>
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
