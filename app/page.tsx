"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { HandyMascot } from "@/components/HandyMascot";
import { useDemoApp } from "@/components/DemoAppProvider";
import type { UserRole } from "@/types/database";

export default function LoginPage() {
  const router = useRouter();
  const { setActiveRole } = useDemoApp();
  const [role, setRole] = useState<UserRole>("homeowner");
  const [email, setEmail] = useState("rani.demo@toolmate.id");
  const [password, setPassword] = useState("demo-password");
  const [showPw, setShowPw] = useState(false);

  function handleRoleChange(nextRole: UserRole) {
    setRole(nextRole);
    setEmail(
      nextRole === "homeowner" ? "rani.demo@toolmate.id" : "budi@toolmate.demo"
    );
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setActiveRole(role);
    router.push(role === "technician" ? "/tech/jobs" : "/home");
  }

  return (
    <div className="flex flex-1 flex-col bg-[#F6F6F6] md:grid md:grid-cols-12">
      {/* Solid Dark Cocoa Hero Column / Header */}
      <section className="flex flex-col justify-between bg-[#302421] px-6 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-8 text-white md:col-span-5 md:px-8 md:py-12">
        <div>
          <LogoLockup variant="dark" size="md" />
          <div className="mt-6 flex items-center gap-4 md:flex-col md:items-start">
            <HandyMascot pose="idle" size={88} className="shrink-0" />
            <div className="text-left">
              <h1 className="font-display text-[22px] font-extrabold leading-[1.2] text-white md:text-[26px]">
                Trusted home repairs with escrow protection
              </h1>
              <p className="mt-2 text-[13px] leading-[1.5] text-white/80">
                Scan the issue first, spot electrical or water hazards early,
                and book KTP-verified Depok technicians.
              </p>
            </div>
          </div>
        </div>

        <ul className="mt-6 hidden space-y-2.5 border-t border-white/15 pt-5 text-left text-[12.5px] font-medium text-white/90 md:block">
          <li className="flex items-center gap-2">
            <ShieldCheck size={15} strokeWidth={1.75} className="shrink-0 text-[#E63E32]" />
            <span>Rp 35,000 inspection fee protected in Escrow</span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 size={15} strokeWidth={1.75} className="shrink-0 text-[#15803D]" />
            <span>Itemized quotes deducted by your Rp 35,000 fee</span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 size={15} strokeWidth={1.75} className="shrink-0 text-[#F59E0B]" />
            <span>Handy AI triage before any technician dispatches</span>
          </li>
        </ul>
      </section>

      {/* White Auth Panel */}
      <section className="flex flex-1 flex-col justify-center px-5 py-6 md:col-span-7 md:px-10">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="rounded-xl border border-[#E6E1DE] bg-white p-5 text-left">
            <h2 className="font-display text-[19px] font-extrabold text-[#302421]">
              Sign in to ToolMate
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
              Continue with your homeowner or technician account.
            </p>

            {/* Role Toggle */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRoleChange("homeowner")}
                className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-center text-[12.5px] font-bold transition-colors ${
                  role === "homeowner"
                    ? "border-[#302421] bg-[#302421] text-white"
                    : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                }`}
              >
                <span>Homeowner</span>
              </button>
              <button
                type="button"
                onClick={() => handleRoleChange("technician")}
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

            <form onSubmit={handleLogin} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[12px] font-bold text-[#302421]"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[12px] font-bold text-[#302421]"
                >
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="login-password"
                    type={showPw ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] pr-11 pl-3.5 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPw ? "Hide password" : "Show password"}
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-[10px] text-[#6B625E] hover:bg-[#FAF8F7]"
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
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                Log In
              </button>
            </form>

            {/* Centered "or" Divider */}
            <div className="my-4 flex items-center gap-3 text-center">
              <div className="h-px flex-1 bg-[#EFECE9]" />
              <span className="text-[11.5px] font-semibold text-[#6B625E]">
                or
              </span>
              <div className="h-px flex-1 bg-[#EFECE9]" />
            </div>

            <Link
              href="/demo"
              className="flex h-12 w-full items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Try Instant Demo
            </Link>

            <p className="mt-4 text-center text-[12.5px] text-[#6B625E]">
              New to ToolMate?{" "}
              <Link
                href="/signup"
                className="font-bold text-[#E63E32] underline-offset-2 hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>

          <p className="mt-4 text-center text-[11px] font-medium text-[#6B625E]">
            Support: help@toolmate.id · Depok Service Area
          </p>
        </div>
      </section>
    </div>
  );
}
