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
    viewMode,
    userLocation,
    setLocationModalOpen,
    resetDemo,
  } = useDemoApp();

  const [modalKey, setModalKey] = useState<ProfileModalKey>(null);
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
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col bg-[#FFF8F5] px-5 pt-10 @3xl:px-6 @3xl:pt-8">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-[26px] font-extrabold tracking-tight text-[#302421]">
            Profile
          </h1>
          <p className="text-[12px] text-[#7A6A65]">
            Account, safety preferences &amp; demo controls
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalKey("preferences")}
          title="Preferences & Notifications"
          aria-label="Open preferences and notifications"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE3DE] bg-white text-[#302421] transition-colors hover:border-[#E63E32] hover:bg-[#FFF1EC]"
        >
          <Settings size={18} strokeWidth={1.75} />
        </button>
      </header>

      {toastMessage && (
        <div
          role="status"
          className="mt-3 flex items-center justify-between rounded-[14px] border border-[#16A34A] bg-[#F0FDF4] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#15803D]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2
              size={15}
              strokeWidth={1.75}
              className="shrink-0"
            />
            <span>{toastMessage}</span>
          </span>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 @3xl:grid-cols-12">
        {/* Left Column: Identity + Role Switcher + Verified Standards */}
        <div className="space-y-3 @3xl:col-span-6">
          {/* Identity Card */}
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <div className="flex items-start gap-3.5">
              <div
                className={`relative flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full font-display text-[19px] font-extrabold ${
                  isTech
                    ? "bg-[#302421] text-white"
                    : "bg-[#FFD5CF] text-[#E63E32]"
                }`}
              >
                {activeInitials}
                {isTech && (
                  <span
                    className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white ${
                      isOnline ? "bg-[#16A34A]" : "bg-[#7A6A65]"
                    }`}
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-display text-[17px] font-bold text-[#302421]">
                    {activeName}
                  </span>
                  <span
                    className={`rounded-[8px] px-2 py-0.5 text-[11px] font-bold ${
                      isTech
                        ? "bg-[#302421] text-white"
                        : "bg-[#FFD5CF] text-[#E63E32]"
                    }`}
                  >
                    {isTech ? "Technician" : "Homeowner"}
                  </span>
                  {isTech && (
                    <span className="inline-flex items-center gap-1 rounded-[8px] bg-[#F0FDF4] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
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
                  <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[12.5px] text-[#7A6A65]">
                    <span>{technicianProfile.specialty}</span>
                    <span>•</span>
                    <Star
                      size={12}
                      strokeWidth={1.65}
                      className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                    />
                    <span>4.9 (42 jobs)</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-[12.5px] text-[#7A6A65]">
                    Renter • {userLocation.area}
                  </p>
                )}

                <p className="mt-0.5 truncate text-[12px] text-[#7A6A65]">
                  {activeEmail} • {activePhone}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalKey("edit_profile")}
                aria-label="Edit profile"
                title="Edit Profile"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EFE3DE] bg-[#FFF8F5] text-[#302421] transition-colors hover:border-[#E63E32] hover:bg-[#FFF1EC] hover:text-[#E63E32]"
              >
                <Pencil size={15} strokeWidth={1.75} />
              </button>
            </div>

            {isTech && (
              <div className="mt-3.5 flex items-center justify-between border-t border-[#F3E9E5] pt-3">
                <div className="text-[12px]">
                  <span className="font-bold text-[#302421]">
                    Availability Status
                  </span>
                  <p className="text-[11px] text-[#7A6A65]">
                    Synced live with Incoming Jobs dashboard
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOnline}
                  onClick={() => setIsOnline(!isOnline)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#EFE3DE] bg-[#FFF8F5] px-2.5 py-1 text-[12px] font-bold text-[#302421]"
                >
                  <span
                    className={`relative flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                      isOnline ? "bg-[#16A34A]" : "bg-[#7A6A65]"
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

          {/* Demo Role Switcher Card */}
          <section className="rounded-[20px] bg-cocoa-glow p-4 shadow-card">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white/10 text-[#FFD5CF]">
                <ArrowLeftRight size={18} strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[15px] font-bold text-white">
                  Demo Role Switcher
                </h2>
                <p className="truncate text-[12px] text-[#FFD5CF]">
                  Active:{" "}
                  {isTech
                    ? `Technician • ${technicianProfile.fullName}`
                    : `Homeowner • ${homeownerProfile.fullName}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSwitchRole}
              className="mt-3 flex h-[46px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#E63E32] font-display text-[14px] font-bold text-white shadow-cta transition-transform active:scale-[0.98]"
            >
              <ArrowLeftRight
                size={15}
                strokeWidth={1.75}
                className="shrink-0"
              />
              <span>
                {isTech
                  ? `Switch to Homeowner (${homeownerProfile.fullName})`
                  : `Switch to Technician (${technicianProfile.fullName})`}
              </span>
            </button>
          </section>

          {/* Clickable Verified Standards Card */}
          <button
            type="button"
            onClick={() => setModalKey("verification")}
            className="w-full rounded-[20px] border border-[#EFE3DE] bg-white p-4 text-left shadow-card transition-colors hover:border-[#16A34A]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#F0FDF4] text-[#16A34A]">
                  <ShieldCheck size={18} strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="font-display text-[14.5px] font-bold text-[#302421]">
                    Verified Standards
                  </h2>
                  <p className="text-[11.5px] text-[#7A6A65]">
                    Tap to view our 3-layer safety check
                  </p>
                </div>
              </div>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-[#7A6A65]"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {["KTP Checked", "Skill Verified", "Real Reviews"].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1 rounded-[12px] bg-[#DCFCE7] px-2.5 py-1 text-[11.5px] font-semibold text-[#15803D]"
                >
                  <CheckCircle2
                    size={12}
                    strokeWidth={1.65}
                    className="shrink-0"
                  />
                  {badge}
                </span>
              ))}
            </div>
          </button>
        </div>

        {/* Right Column: Grouped Settings Menus + Demo Controls & Session */}
        <div className="space-y-3.5 @3xl:col-span-6">
          {/* Group 1: Account & Safety */}
          <div>
            <h2 className="mb-1.5 px-1 font-display text-[12px] font-bold uppercase tracking-wider text-[#7A6A65]">
              Account &amp; Safety
            </h2>
            <section className="overflow-hidden rounded-[20px] border border-[#EFE3DE] bg-white shadow-card">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FFF8F5]"
              >
                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[10px] bg-[#FFF1EE] text-[#E63E32]">
                  <MapPin size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Saved Addresses
                  </div>
                  <div className="truncate text-[11.5px] text-[#7A6A65]">
                    {userLocation.area} • {userLocation.address}
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#7A6A65]"
                />
              </button>

              <div className="flex items-center justify-between gap-3 border-t border-[#F3E9E5] bg-[#FFF8F5]/60 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-[#7A6A65]">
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
                  className={`relative flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    privacyHideAddress ? "bg-[#16A34A]" : "bg-[#D6CCC8]"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform ${
                      privacyHideAddress ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalKey("escrow")}
                className="flex w-full items-center gap-3 border-t border-[#F3E9E5] px-4 py-3.5 text-left transition-colors hover:bg-[#FFF8F5]"
              >
                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[10px] bg-[#F0FDF4] text-[#16A34A]">
                  <ShieldCheck size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Escrow Protection
                  </div>
                  <div className="text-[11.5px] text-[#7A6A65]">
                    How your Rp 35,000 &amp; repair balance stay protected
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#7A6A65]"
                />
              </button>

              <button
                type="button"
                onClick={() => setModalKey("payment_payout")}
                className="flex w-full items-center gap-3 border-t border-[#F3E9E5] px-4 py-3.5 text-left transition-colors hover:bg-[#FFF8F5]"
              >
                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[10px] bg-[#FFF1EE] text-[#E63E32]">
                  <Wallet size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Payment &amp; Payout Account
                  </div>
                  <div className="truncate text-[11.5px] text-[#7A6A65]">
                    {isTech
                      ? `${primaryPayout?.bankName} ${primaryPayout?.maskedNumber} • Sandbox Mode`
                      : `${paymentMethod === "qris" ? "QRIS Instant" : "E-Wallet / Virtual Account"} • Sandbox Mode`}
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#7A6A65]"
                />
              </button>
            </section>
          </div>

          {/* Group 2: App Settings */}
          <div>
            <h2 className="mb-1.5 px-1 font-display text-[12px] font-bold uppercase tracking-wider text-[#7A6A65]">
              App Settings
            </h2>
            <section className="overflow-hidden rounded-[20px] border border-[#EFE3DE] bg-white shadow-card">
              <button
                type="button"
                onClick={() => setModalKey("preferences")}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FFF8F5]"
              >
                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[10px] bg-[#FFF1EE] text-[#E63E32]">
                  <SlidersHorizontal size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Preferences &amp; Notifications
                  </div>
                  <div className="text-[11.5px] text-[#7A6A65]">
                    Alerts {preferences.orderAlerts ? "On" : "Off"} • Handy{" "}
                    {preferences.showFloatingHandy ? "Visible" : "Hidden"}
                    <span className="hidden md:inline">
                      {" "}
                      •{" "}
                      {viewMode === "mobile-preview"
                        ? "Mobile View"
                        : "Laptop View"}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#7A6A65]"
                />
              </button>

              <button
                type="button"
                onClick={() => setModalKey("help_safety")}
                className="flex w-full items-center gap-3 border-t border-[#F3E9E5] px-4 py-3.5 text-left transition-colors hover:bg-[#FFF8F5]"
              >
                <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[10px] bg-[#FFF1EE] text-[#E63E32]">
                  <HelpCircle size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#302421]">
                    Help &amp; Safety Center
                  </div>
                  <div className="text-[11.5px] text-[#7A6A65]">
                    FAQs, electrical safety &amp; Ask Handy
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#7A6A65]"
                />
              </button>
            </section>
          </div>

          {/* Demo Controls & Session */}
          <section className="rounded-[20px] border border-[#EFE3DE] bg-white p-4 shadow-card">
            <h2 className="font-display text-[12px] font-bold uppercase tracking-wider text-[#7A6A65]">
              Demo Controls &amp; Session
            </h2>
            <div className="mt-3 flex flex-col gap-2.5 @2xl:flex-row">
              <button
                type="button"
                onClick={() => setModalKey("reset_confirm")}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] px-4 font-display text-[13.5px] font-bold text-[#302421] transition-colors hover:border-[#E63E32] hover:bg-[#FFF1EC]"
              >
                <RotateCcw
                  size={15}
                  strokeWidth={1.75}
                  className="shrink-0 text-[#7A6A65]"
                />
                <span>Reset Demo Data</span>
              </button>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] border border-[#FFD5CF] bg-[#FFF1EC] px-4 font-display text-[13.5px] font-bold text-[#E63E32] transition-colors hover:bg-[#FFD5CF]"
              >
                <LogOut size={15} strokeWidth={1.75} className="shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      <ProfileModals
        activeModal={modalKey}
        onClose={() => setModalKey(null)}
        onProfileSaved={showBanner}
        onResetConfirmed={() => {
          resetDemo();
          showBanner("All demo data reset to fresh defaults");
        }}
      />
    </div>
  );
}
