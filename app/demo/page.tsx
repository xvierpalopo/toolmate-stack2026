"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, Home, Wrench } from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { HandyMascot } from "@/components/HandyMascot";
import { useDemoApp } from "@/components/DemoAppProvider";
import { DisplayModeInlineToggle } from "@/components/DisplayModeSwitcher";

export default function DemoEntryPage() {
  const router = useRouter();
  const { setActiveRole, homeownerProfile, technicianProfile, userLocation } =
    useDemoApp();

  return (
    <div className="flex flex-1 flex-col bg-[#FFF8F5] @3xl:items-center @3xl:justify-center @3xl:px-6 @3xl:py-10">
      <div className="flex flex-1 flex-col px-5 pt-12 pb-6 @3xl:flex-none @3xl:grid @3xl:w-full @3xl:max-w-4xl @3xl:grid-cols-2 @3xl:overflow-hidden @3xl:rounded-[28px] @3xl:border @3xl:border-[#EFE3DE] @3xl:bg-white @3xl:p-0 @3xl:shadow-card">
        {/* Desktop Brand Side / Mobile Mascot Bottom */}
        <div className="hidden @3xl:flex flex-col justify-between bg-cocoa-glow p-9 text-white">
          <div>
            <LogoLockup variant="light" />
            <h2 className="mt-6 font-display text-[26px] font-extrabold leading-tight">
              Instant Hackathon Demo
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#D9CDC9]">
              Jump straight in as Homeowner {homeownerProfile.fullName} or Technician {technicianProfile.fullName} with shared live state across booking, quote approval, and 1-tap schedule locking.
            </p>
          </div>
          <div className="flex justify-center py-2">
            <HandyMascot pose="happy" size={168} />
          </div>
          <p className="text-[12px] font-medium text-[#D9CDC9]">
            Depok Area Preview • STACK 2026
          </p>
        </div>

        {/* Role Selector Panel */}
        <div className="flex flex-1 flex-col @3xl:justify-center @3xl:p-9">
          <div className="flex items-center justify-between @3xl:mb-6">
            <Link
              href="/"
              aria-label="Back to login"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] hover:border-[#E63E32]"
            >
              <ChevronLeft size={18} strokeWidth={1.75} />
            </Link>
            <div className="@3xl:hidden">
              <LogoLockup variant="dark" size="sm" />
            </div>
            <div className="w-10" />
          </div>

          <div className="mt-6 @3xl:mt-0">
            <h1 className="font-display text-[28px] font-extrabold tracking-tight text-[#302421]">
              Instant Demo
            </h1>
            <p className="mt-1 text-[14px] text-[#7A6A65]">
              Choose a role to preview ToolMate.
            </p>
          </div>

          <div className="mt-7 space-y-3.5">
            <button
              type="button"
              onClick={() => {
                setActiveRole("homeowner");
                router.push("/home");
              }}
              className="flex h-[96px] w-full items-center gap-3.5 rounded-[20px] border border-[#EFE3DE] bg-white px-4 text-left shadow-card transition-transform hover:border-[#E63E32] active:scale-[0.98]"
            >
              <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-[#FFE7E3] text-[#E63E32]">
                <Home size={22} strokeWidth={1.75} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display text-[17px] font-bold text-[#302421]">
                  Homeowner
                </div>
                <div className="mt-0.5 text-[13px] text-[#7A6A65]">
                  {homeownerProfile.fullName} • {userLocation.area}
                </div>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E63E32] text-white">
                <ArrowRight size={16} strokeWidth={1.75} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveRole("technician");
                router.push("/tech/jobs");
              }}
              className="flex h-[96px] w-full items-center gap-3.5 rounded-[20px] border border-[#EFE3DE] bg-white px-4 text-left shadow-card transition-transform hover:border-[#302421] active:scale-[0.98]"
            >
              <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-[#302421] text-white">
                <Wrench size={22} strokeWidth={1.75} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display text-[17px] font-bold text-[#302421]">
                  Technician
                </div>
                <div className="mt-0.5 text-[13px] text-[#7A6A65]">
                  {technicianProfile.fullName} • {technicianProfile.specialty}
                </div>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#302421] text-white">
                <ArrowRight size={16} strokeWidth={1.75} />
              </span>
            </button>
          </div>

          <div className="mt-5">
            <DisplayModeInlineToggle
              label="Display Layout"
              description="Preview frame on laptop"
            />
          </div>

          <div className="mt-8 flex flex-1 items-center justify-center @3xl:hidden">
            <HandyMascot pose="happy" size={158} />
          </div>

          <p className="pt-4 text-center text-[12px] font-medium text-[#A8968F] @3xl:mt-6">
            Depok Area Preview
          </p>
        </div>
      </div>
    </div>
  );
}
