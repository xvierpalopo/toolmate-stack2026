"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  RotateCcw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Wallet,
} from "lucide-react";
import { getInitials, useDemoApp } from "@/components/DemoAppProvider";
import {
  ProfileModals,
  type ProfileModalKey,
} from "@/components/ProfileModals";
import { PrivacyEthicsModal } from "@/components/PrivacyEthicsModal";

export default function ProfilePage() {
  const router = useRouter();
  const {
    activeRole,
    setActiveRole,
    isOnline,
    setIsOnline,
    homeownerProfile,
    technicianProfile,
    privacyHideAddress,
    setPrivacyHideAddress,
    paymentMethod,
    payoutAccounts,
    preferences,
    userLocation,
    liveGpsActive,
    consentAt,
    recordConsent,
    setLocationModalOpen,
    resetDemo,
  } = useDemoApp();

  const [modalKey, setModalKey] = useState<ProfileModalKey>(null);
  const [ethicsOpen, setEthicsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isTech = activeRole === "technician";
  const activeName = isTech
    ? technicianProfile.fullName
    : homeownerProfile.fullName;
  const activeEmail = isTech ? technicianProfile.email : homeownerProfile.email;
  const activePhone = isTech ? technicianProfile.phone : homeownerProfile.phone;
  const activeInitials = getInitials(activeName);

  const primaryPayout =
    payoutAccounts.find((a) => a.isPrimary) || payoutAccounts[0];

  function handleSwitchRole() {
    const nextRole = isTech ? "homeowner" : "technician";
    setActiveRole(nextRole);
    router.push(nextRole === "technician" ? "/tech/jobs" : "/home");
  }

  function showBanner(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  return (
    <div className="flex w-full flex-1 flex-col bg-[#F6F6F6] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="text-left">
          <h1 className="font-display text-[22px] font-extrabold tracking-tight text-[#302421]">
            Profile
          </h1>
          <p className="text-[12px] text-[#6B625E]">
            Account, safety preferences &amp; demo controls
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalKey("preferences")}
          title="Preferences & Notifications"
          aria-label="Open preferences and notifications"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <Settings size={17} strokeWidth={1.75} />
        </button>
      </header>

      {toastMessage && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-[#15803D] bg-[#F0FDF4] px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-[#15803D]"
        >
          <CheckCircle2 size={15} strokeWidth={1.75} className="shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4">
        {/* Identity + Attached Dark Switch Strip + Verified Standards */}
        <div className="space-y-3">
          <div className="overflow-hidden rounded-xl border border-[#E6E1DE] bg-white">
            {/* Identity Card Top */}
            <section className="p-4">
              <div className="flex items-start gap-3.5">
                <div
                  className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-center font-display text-[17px] font-extrabold ${
                    isTech
                      ? "bg-[#302421] text-white"
                      : "bg-[#FEECEB] text-[#E63E32]"
                  }`}
                >
                  {activeInitials}
                  {isTech && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                        isOnline ? "bg-[#15803D]" : "bg-[#6B625E]"
                      }`}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-display text-[16.5px] font-bold text-[#302421]">
                      {activeName}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-center text-[10.5px] font-bold ${
                        isTech
                          ? "bg-[#302421] text-white"
                          : "bg-[#FEECEB] text-[#E63E32]"
                      }`}
                    >
                      {isTech ? "Technician" : "Homeowner"}
                    </span>
                    {isTech && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F0FDF4] px-2 py-0.5 text-center text-[10.5px] font-semibold text-[#15803D]">
                        <CheckCircle2
                          size={11}
                          strokeWidth={1.65}
                          className="shrink-0"
                        />
                        KTP Verified
                      </span>
                    )}
                  </div>

                  {isTech ? (
                    <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[12.5px] text-[#6B625E]">
                      <span>{technicianProfile.specialty}</span>
                      <span>·</span>
                      <Star
                        size={12}
                        strokeWidth={1.65}
                        className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                      />
                      <span>4.9 (42 jobs)</span>
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[12.5px] text-[#6B625E]">
                      Renter · {userLocation.area}
                    </p>
                  )}

                  <p className="mt-0.5 truncate text-[12px] text-[#6B625E]">
                    {activeEmail} · {activePhone}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setModalKey("edit_profile")}
                  aria-label="Edit profile"
                  title="Edit Profile"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  <Pencil size={15} strokeWidth={1.75} />
                </button>
              </div>

              {isTech && (
                <div className="mt-3.5 flex items-center justify-between border-t border-[#EFECE9] pt-3 text-left">
                  <div className="text-[12px]">
                    <span className="font-bold text-[#302421]">
                      Availability Status
                    </span>
                    <p className="text-[11px] text-[#6B625E]">
                      Synced live with Incoming Jobs dashboard
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOnline}
                    onClick={() => setIsOnline(!isOnline)}
                    className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-[#E6E1DE] bg-[#F6F6F6] px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
                  >
                    <span
                      className={`relative flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                        isOnline ? "bg-[#15803D]" : "bg-[#6B625E]"
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full bg-white transition-transform ${
                          isOnline ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </span>
                    <span>{isOnline ? "Online" : "Offline"}</span>
                  </button>
                </div>
              )}
            </section>

            {/* Attached Dark Strip: Switch Role */}
            <section className="flex items-center justify-between gap-3 bg-[#302421] px-4 py-3 text-left">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
                  <ArrowLeftRight size={15} strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-[13.5px] font-bold text-white">
                    Switch Role
                  </div>
                  <p className="truncate text-[11.5px] text-[#D6CFCB]">
                    Currently: {isTech ? "Technician" : "Homeowner"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSwitchRole}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E63E32] px-3.5 text-center font-display text-[12.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                {isTech ? "To Homeowner" : "To Technician"}
              </button>
            </section>
          </div>

          {/* Clickable Verified Standards Card */}
          <button
            type="button"
            onClick={() => setModalKey("verification")}
            className="w-full rounded-xl border border-[#E6E1DE] bg-white p-4 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
                  <ShieldCheck size={18} strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="font-display text-[14.5px] font-bold text-[#302421]">
                    Verified Standards
                  </h2>
                  <p className="text-[11.5px] text-[#6B625E]">
                    Every technician passes 3 checks
                  </p>
                </div>
              </div>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-[#6B625E]"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {["KTP Checked", "Skill Verified", "Verified Bookings"].map(
                (badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1 rounded-md bg-[#F0FDF4] px-2.5 py-1 text-center text-[11.5px] font-semibold text-[#15803D]"
                  >
                    <CheckCircle2
                      size={12}
                      strokeWidth={1.65}
                      className="shrink-0"
                    />
                    {badge}
                  </span>
                )
              )}
            </div>
          </button>
        </div>

        {/* Grouped Settings Menus + Demo Controls & Session */}
        <div className="space-y-3.5">
          {/* Group 1: Account & Safety */}
          <div>
            <h2 className="mb-1.5 px-1 text-left font-display text-[11.5px] font-bold uppercase tracking-wider text-[#6B625E]">
              Account &amp; Safety
            </h2>
            <section className="overflow-hidden rounded-xl border border-[#E6E1DE] bg-white divide-y divide-[#EFECE9]">
              <button
                type="button"
                onClick={() => setModalKey("escrow")}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
                  <ShieldCheck size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Payment Protection
                  </div>
                  <div className="text-[11.5px] text-[#6B625E]">
                    Repair payment held until you approve
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#6B625E]"
                />
              </button>

              <div>
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                    <MapPin size={16} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#302421]">
                      <span>Saved Addresses</span>
                      {liveGpsActive && (
                        <span className="rounded border border-[#15803D] bg-[#F0FDF4] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[#15803D]">
                          Live GPS
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11.5px] text-[#6B625E]">
                      {userLocation.area} · {userLocation.address}
                    </div>
                  </div>
                  <ChevronRight
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0 text-[#6B625E]"
                  />
                </button>

                <div className="flex items-center justify-between gap-3 border-t border-[#EFECE9] bg-[#FAF8F7] px-4 py-2.5 text-left">
                  <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-[#6B625E]">
                    <Lock
                      size={13}
                      strokeWidth={1.65}
                      className="shrink-0 text-[#E63E32]"
                    />
                    <span className="truncate font-medium">
                      Hide exact address until technician accepts
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={privacyHideAddress}
                    aria-label="Hide exact address until technician accepts"
                    onClick={() => setPrivacyHideAddress(!privacyHideAddress)}
                    className={`relative flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                      privacyHideAddress ? "bg-[#15803D]" : "bg-[#D6CFCB]"
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-white transition-transform ${
                        privacyHideAddress ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalKey("payment_payout")}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                  <Wallet size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    {isTech ? "Payout Accounts" : "Payment Method"}
                  </div>
                  <div className="truncate text-[11.5px] text-[#6B625E]">
                    {isTech
                      ? `${primaryPayout?.bankName} ${primaryPayout?.maskedNumber} · Sandbox Mode`
                      : `${paymentMethod === "qris" ? "QRIS Instant" : "Virtual Account"} · Sandbox Mode`}
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#6B625E]"
                />
              </button>
            </section>
          </div>

          {/* Group 2: App Settings */}
          <div>
            <h2 className="mb-1.5 px-1 text-left font-display text-[11.5px] font-bold uppercase tracking-wider text-[#6B625E]">
              App Settings
            </h2>
            <section className="overflow-hidden rounded-xl border border-[#E6E1DE] bg-white divide-y divide-[#EFECE9]">
              <button
                type="button"
                onClick={() => setModalKey("preferences")}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                  <SlidersHorizontal size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Preferences &amp; Notifications
                  </div>
                  <div className="text-[11.5px] text-[#6B625E]">
                    Alerts {preferences.orderAlerts ? "On" : "Off"} · Handy{" "}
                    {preferences.showFloatingHandy ? "Visible" : "Hidden"}
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#6B625E]"
                />
              </button>

              <button
                type="button"
                onClick={() => setEthicsOpen(true)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
                  <Lock size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#302421]">
                    <span>Privacy &amp; Data Ethics</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[9.5px] font-bold leading-none ${
                        liveGpsActive
                          ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                          : "border-[#E6E1DE] bg-[#F6F6F6] text-[#6B625E]"
                      }`}
                    >
                      {liveGpsActive ? "Live GPS Active" : "Manual Area"}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-[#6B625E]">
                    {consentAt
                      ? "Consent recorded · Address & AI safeguards"
                      : "Review consent & location controls"}
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#6B625E]"
                />
              </button>

              <button
                type="button"
                onClick={() => setModalKey("help_safety")}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                  <HelpCircle size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Help &amp; Safety Center
                  </div>
                  <div className="text-[11.5px] text-[#6B625E]">
                    FAQs, electrical safety &amp; Ask Handy
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#6B625E]"
                />
              </button>
            </section>
          </div>

          {/* Demo Controls & Session */}
          <section className="rounded-xl border border-[#E6E1DE] bg-white p-4">
            <h2 className="text-left font-display text-[11.5px] font-bold uppercase tracking-wider text-[#6B625E]">
              Demo Controls &amp; Session
            </h2>
            <div className="mt-3 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setModalKey("reset_confirm")}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E6E1DE] bg-white px-4 text-center font-display text-[13.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <RotateCcw
                  size={15}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#6B625E]"
                />
                <span>Reset Demo Data</span>
              </button>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E6E1DE] bg-[#FEECEB] px-4 text-center font-display text-[13.5px] font-bold text-[#E63E32] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <LogOut size={15} strokeWidth={1.75} className="shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      <p className="mt-6 text-center text-[11.5px] font-medium text-[#6B625E]">
        Support: help@toolmate.id · Depok Service Area
      </p>

      <ProfileModals
        activeModal={modalKey}
        onClose={() => setModalKey(null)}
        onProfileSaved={showBanner}
        onResetConfirmed={async () => {
          const res = await resetDemo();
          showBanner(
            res.ok
              ? "Demo data reset to initial Depok pilot state."
              : res.error || "Unable to reset demo data."
          );
        }}
      />

      <PrivacyEthicsModal
        open={ethicsOpen}
        onClose={() => setEthicsOpen(false)}
        showAcceptAction={!consentAt}
        onAccept={() => {
          recordConsent();
          showBanner("Privacy & Data Ethics consent recorded.");
        }}
        consentAt={consentAt}
        liveGpsActive={liveGpsActive}
        locationArea={userLocation.area}
      />
    </div>
  );
}
