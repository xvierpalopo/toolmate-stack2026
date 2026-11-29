"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Home,
  RotateCcw,
  Wrench,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { useDemoApp } from "@/components/DemoAppProvider";

export default function DemoRoleSelectorPage() {
  const router = useRouter();
  const { setActiveRole, resetDemo, consentAt, recordConsent } = useDemoApp();
  const [resetting, setResetting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  function enterHomeowner() {
    if (!consentAt) recordConsent();
    setActiveRole("homeowner");
    router.push("/home");
  }

  function enterTechnician() {
    if (!consentAt) recordConsent();
    setActiveRole("technician");
    router.push("/tech/jobs");
  }

  async function handleResetDemo() {
    if (resetting) return;
    setResetting(true);
    setToastMsg(null);
    const res = await resetDemo();
    setResetting(false);
    setToastMsg(
      res.ok
        ? "Demo data restored to starting state."
        : res.error || "Unable to reset demo data."
    );
  }

  return (
    <div className="flex min-h-dvh w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.75rem))] pb-8">
      {/* Top Bar */}
      <header className="relative flex min-h-[40px] items-center justify-center">
        <Link
          href="/"
          aria-label="Back to sign in"
          className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <LogoLockup variant="light" size="sm" />
      </header>

      {/* Title */}
      <div className="mt-6 text-left">
        <h1 className="font-display text-[22px] font-extrabold tracking-tight text-[#302421]">
          Instant Demo
        </h1>
        <p className="mt-1 text-[13px] text-[#6B625E]">
          Choose a role to preview ToolMate.
        </p>
      </div>

      {toastMsg && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-[#15803D] bg-[#F0FDF4] px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-[#15803D]"
        >
          <CheckCircle2 size={15} strokeWidth={1.75} className="shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Compact Horizontal Role Cards */}
      <div className="mt-5 space-y-3">
        <button
          type="button"
          onClick={enterHomeowner}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F6F6F6] text-[#302421]">
              <Home size={20} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-[16px] font-extrabold text-[#302421]">
                Homeowner
              </div>
              <div className="truncate text-[12.5px] text-[#6B625E]">
                Rani · Kukusan, Depok
              </div>
            </div>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E63E32] text-white">
            <ArrowRight size={18} strokeWidth={2} />
          </span>
        </button>

        <button
          type="button"
          onClick={enterTechnician}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-white">
              <Wrench size={20} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-[16px] font-extrabold text-[#302421]">
                Technician
              </div>
              <div className="truncate text-[12.5px] text-[#6B625E]">
                Pak Budi · AC Specialist
              </div>
            </div>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-white">
            <ArrowRight size={18} strokeWidth={2} />
          </span>
        </button>
      </div>

      {/* Mascot */}
      <img
        src="/mascot/handy-happy.png"
        alt="Handy mascot"
        width={144}
        height={144}
        className="mx-auto my-auto h-36 w-36 object-contain py-4 select-none"
      />

      {/* Calm Secondary Reset & Support */}
      <footer className="mt-auto flex flex-col items-center gap-1.5 pt-2">
        <button
          type="button"
          disabled={resetting}
          onClick={handleResetDemo}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold text-[#6B625E] transition-colors hover:bg-[#EFECE9] hover:text-[#302421] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
        >
          <RotateCcw size={13} strokeWidth={1.75} className="shrink-0" />
          <span>{resetting ? "Resetting..." : "Reset Demo Data"}</span>
        </button>
        <p className="text-center text-[11.5px] font-medium text-[#6B625E]">
          Support: help@toolmate.id
        </p>
      </footer>
    </div>
  );
}
