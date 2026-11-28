"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  Home,
  RotateCcw,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { HandyMascot } from "@/components/HandyMascot";
import { DisplayModeInlineToggle } from "@/components/DisplayModeSwitcher";
import { useDemoApp } from "@/components/DemoAppProvider";

export default function DemoRoleSelectorPage() {
  const router = useRouter();
  const { setActiveRole, resetDemo } = useDemoApp();
  const [resetting, setResetting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  function enterHomeowner() {
    setActiveRole("homeowner");
    router.push("/home");
  }

  function enterTechnician() {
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
        ? "Demo data reset to initial Depok pilot state."
        : res.error || "Unable to reset demo data."
    );
  }

  return (
    <div className="flex flex-1 flex-col bg-[#F6F6F6]">
      {/* Solid Dark Cocoa Header */}
      <header className="w-full bg-[#302421] px-5 pt-10 pb-8 text-white @3xl:px-6 @3xl:pt-8">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              aria-label="Back to log in"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/15 bg-white/10 px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/15"
            >
              <ChevronLeft size={16} strokeWidth={1.75} />
              <span>Log In</span>
            </Link>
            <LogoLockup variant="dark" size="sm" />
          </div>

          <div className="mt-5 flex items-center gap-3.5 text-left">
            <HandyMascot pose="happy" size={76} className="shrink-0" />
            <div>
              <span className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white">
                <ShieldCheck size={12} strokeWidth={1.75} />
                <span>STACK 2026 Interactive Sandbox</span>
              </span>
              <h1 className="mt-1.5 font-display text-[22px] font-extrabold text-white">
                Instant Interactive Demo
              </h1>
              <p className="mt-0.5 text-[12.5px] text-white/80">
                Choose a persona to experience the full live Supabase flow—state
                syncs across roles.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-6 @3xl:px-6">
        {toastMsg && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#15803D] bg-[#F0FDF4] px-4 py-3 text-left text-[13px] font-bold text-[#15803D]">
            <CheckCircle2 size={16} strokeWidth={1.75} className="shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
          {/* Homeowner Persona Card */}
          <section className="flex flex-col justify-between rounded-xl border border-[#E6E1DE] bg-white p-5 text-left">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[15px] font-extrabold text-white">
                  R
                </span>
                <div>
                  <div className="inline-flex items-center gap-1 rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2 py-0.5 text-[10.5px] font-bold text-[#6B625E]">
                    <Home size={11} strokeWidth={1.75} />
                    <span>Homeowner</span>
                  </div>
                  <h2 className="mt-1 font-display text-[17px] font-extrabold text-[#302421]">
                    Rani · Kukusan, Depok
                  </h2>
                </div>
              </div>
              <p className="mt-3 text-[12.5px] leading-[1.45] text-[#6B625E]">
                Test AI issue scanning, nearby AC/Plumbing/Electrical matching,
                direct QRIS / VA checkout, itemized quote approval, and escrow
                protection.
              </p>
            </div>

            <button
              type="button"
              onClick={enterHomeowner}
              className="mt-4 flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 text-center font-display text-[14px] font-bold text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Enter as Homeowner
            </button>
          </section>

          {/* Technician Persona Card */}
          <section className="flex flex-col justify-between rounded-xl border border-[#E6E1DE] bg-white p-5 text-left">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#302421] text-center font-display text-[15px] font-extrabold text-white">
                  PB
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#E6E1DE] bg-[#F6F6F6] px-2 py-0.5 text-[10.5px] font-bold text-[#6B625E]">
                      <Wrench size={11} strokeWidth={1.75} />
                      <span>Technician</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#15803D] bg-[#F0FDF4] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                      <BadgeCheck size={11} strokeWidth={1.75} />
                      <span>KTP Verified</span>
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-[17px] font-extrabold text-[#302421]">
                    Pak Budi · AC Specialist
                  </h2>
                </div>
              </div>
              <p className="mt-3 text-[12.5px] leading-[1.45] text-[#6B625E]">
                Review incoming job briefs, accept or decline bookings, build
                itemized repair quotes, submit Inspection Reports, and manage
                slots.
              </p>
            </div>

            <button
              type="button"
              onClick={enterTechnician}
              className="mt-4 flex h-12 w-full items-center justify-center rounded-xl border border-[#302421] bg-white px-4 text-center font-display text-[14px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Enter as Technician
            </button>
          </section>
        </div>

        {/* Display Mode & Judge 1-Tap Database Reset */}
        <div className="mt-4 space-y-3 rounded-xl border border-[#E6E1DE] bg-white p-4">
          <DisplayModeInlineToggle
            label="Display Layout"
            description="Switch between full laptop workspace or centered mobile frame"
          />

          <div className="h-px bg-[#EFECE9]" />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-left">
              <div className="font-display text-[13.5px] font-bold text-[#302421]">
                Reset Live Database State
              </div>
              <p className="text-[12px] text-[#6B625E]">
                Restore the 7 profiles, 6 Depok technicians, and 12 clean slots
                in Supabase before a new judge walkthrough.
              </p>
            </div>
            <button
              type="button"
              disabled={resetting}
              onClick={handleResetDemo}
              className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#302421] bg-white px-4 text-center font-display text-[13px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              <RotateCcw size={14} strokeWidth={1.75} className="shrink-0" />
              <span>{resetting ? "Resetting..." : "Reset Demo Data"}</span>
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-[11px] font-medium text-[#6B625E]">
          Support: help@toolmate.id · Depok Service Area
        </p>
      </main>
    </div>
  );
}
