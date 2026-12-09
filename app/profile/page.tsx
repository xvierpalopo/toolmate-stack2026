"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronRight,
  Compass,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  RotateCcw,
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
import {
  resetOnboardingAndTour,
  resetTechTour,
} from "@/components/onboardingStorage";

export default function ProfilePage() {
  const router = useRouter();
  const {
    activeRole,
    setActiveRole,
    isOnline,
    setIsOnline,
    homeownerProfile,
    technicianProfile,
    payoutAccounts,
    userLocation,
    liveGpsActive,
    consentAt,
    recordConsent,
    setLocationModalOpen,
    resetDemo,
    signOut,
  } = useDemoApp();

  const [modalKey, setModalKey] = useState<ProfileModalKey>(null);
  const [ethicsOpen, setEthicsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isTech = activeRole === "technician";
  const activeName = isTech
    ? technicianProfile.fullName
    : homeownerProfile.fullName;
  const activeEmail = isTech ? technicianProfile.email : homeownerProfile.email;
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
    <div className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-16">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[22px] font-extrabold tracking-tight text-[var(--text-primary)]">
          Profile
        </h1>
        <button
          type="button"
          onClick={() => setModalKey("preferences")}
          title="Preferences & Notifications"
          aria-label="Open preferences and notifications"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <SlidersHorizontal size={17} strokeWidth={1.75} />
        </button>
      </header>

      {toastMessage && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-[var(--success-fg)]"
        >
          <CheckCircle2 size={15} strokeWidth={1.75} className="shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="mt-4 space-y-3.5">
        {/* Merged User + Dark Switch Role Card */}
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <section className="p-4">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-center font-display text-[17px] font-extrabold ${
                  isTech
                    ? "bg-[var(--bg-header)] text-white"
                    : "bg-[var(--bg-canvas)] text-[var(--accent-primary)]"
                }`}
              >
                {activeInitials}
              </div>

              <div className="min-w-0 flex-1 text-left">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-display text-[16.5px] font-bold text-[var(--text-primary)]">
                    {activeName}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-center text-[10.5px] font-bold ${
                      isTech
                        ? "bg-[var(--bg-header)] text-white"
                        : "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                    }`}
                  >
                    {isTech ? "Technician" : "Homeowner"}
                  </span>
                </div>

                {isTech ? (
                  <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[12.5px] text-[var(--text-secondary)]">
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
                  <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                    Renter · {userLocation.area}
                  </p>
                )}

                <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                  <span className="truncate">{activeEmail}</span>
                  <CheckCircle2
                    size={13}
                    strokeWidth={1.75}
                    className="shrink-0 text-[var(--success-fg)]"
                  />
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalKey("edit_profile")}
                aria-label="Edit profile"
                title="Edit Profile"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <Pencil size={15} strokeWidth={1.75} />
              </button>
            </div>

            {isTech && (
              <div className="mt-3.5 flex items-center justify-between border-t border-[var(--border-divider)] pt-3 text-left">
                <div className="text-[12px]">
                  <span className="font-bold text-[var(--text-primary)]">
                    Availability Status
                  </span>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Shown to nearby homeowners
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOnline}
                  onClick={() => setIsOnline(!isOnline)}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <span
                    className={`relative flex h-5 w-9 items-center rounded-lg p-0.5 transition-colors ${
                      isOnline ? "bg-[#15803D]" : "bg-[#6B625E]"
                    }`}
                  >
                    <span
                      className={`h-4 w-3.5 rounded-md bg-[var(--bg-card)] transition-transform ${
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
          <section className="flex items-center justify-between gap-3 bg-[var(--bg-header)] px-4 py-3 text-left">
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
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-3.5 text-center font-display text-[12.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              {isTech ? "To Homeowner" : "To Technician"}
            </button>
          </section>
        </div>

        {/* Verified Standards Card */}
        <button
          type="button"
          onClick={() => setModalKey("verification")}
          className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--success-bg)] text-[var(--success-fg)]">
                <ShieldCheck size={18} strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
                  Verified Standards
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  Every technician passes 3 checks
                </p>
              </div>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
          </div>

          <div className="mt-2.5 flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar min-[410px]:gap-1.5">
            {["KTP Checked", "Skill Verified", "Verified Bookings"].map(
              (badge) => (
                <span
                  key={badge}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[var(--bg-canvas)] px-1.5 py-1 text-center text-[9.5px] font-semibold tracking-[-0.01em] text-[var(--success-fg)] min-[410px]:px-2 min-[410px]:text-[11px] min-[410px]:tracking-normal"
                >
                  <CheckCircle2
                    size={10}
                    strokeWidth={1.75}
                    className="shrink-0"
                  />
                  {badge}
                </span>
              )
            )}
          </div>
        </button>

        {/* Single Clean Menu Card */}
        <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] divide-y divide-[var(--border-divider)]">
          <button
            type="button"
            onClick={() => setModalKey("escrow")}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)]">
              <ShieldCheck size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                Payment Protection
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)]">
                Repair payment held until you approve
              </div>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
          </button>

          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)]">
              <MapPin size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                <span>Saved Addresses</span>
                {liveGpsActive && (
                  <span className="rounded border border-[var(--success-border)] bg-[var(--success-bg)] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[var(--success-fg)]">
                    Live GPS
                  </span>
                )}
              </div>
              <div className="truncate text-[11.5px] text-[var(--text-secondary)]">
                Home · {userLocation.area}
              </div>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
          </button>

          <button
            type="button"
            onClick={() => setModalKey("payment_payout")}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)]">
              <Wallet size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                {isTech ? "Payout Accounts" : "Payment & Refunds"}
              </div>
              <div className="truncate text-[11.5px] text-[var(--text-secondary)]">
                {isTech
                  ? `${primaryPayout?.bankName} ${primaryPayout?.maskedNumber}`
                  : "QRIS Instant & Virtual Account"}
              </div>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
          </button>

          <button
            type="button"
            onClick={() => setEthicsOpen(true)}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)]">
              <Lock size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                Privacy &amp; Data Ethics
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)]">
                {consentAt
                  ? "Consent recorded · Location & data controls"
                  : "Review consent · Location & data controls"}
              </div>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
          </button>

          <button
            type="button"
            onClick={() => setModalKey("help_safety")}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)]">
              <HelpCircle size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                Help &amp; Safety
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)]">
                Report an issue or contact support
              </div>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              if (isTech) {
                resetTechTour();
                router.push("/tech/jobs");
              } else {
                resetOnboardingAndTour();
                setActiveRole("homeowner");
                router.push("/home");
              }
            }}
            className="tm-tactile flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
              <Compass size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                {isTech ? "Replay Technician Tour" : "Replay Welcome & Tour"}
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)]">
                {isTech
                  ? "Preview 3-step technician workflow guide"
                  : "Preview first-time onboarding and home tour"}
              </div>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
          </button>
        </section>

        {/* Bottom Action Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setModalKey("reset_confirm")}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <RotateCcw
              size={14}
              strokeWidth={1.75}
              className="shrink-0 text-[var(--text-secondary)]"
            />
            <span>Reset Demo Data</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center font-display text-[13px] font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <LogOut size={14} strokeWidth={1.75} className="shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <p className="mt-5 text-center text-[11.5px] font-medium text-[var(--text-secondary)]">
        Support: help@toolmate.id
      </p>

      <ProfileModals
        activeModal={modalKey}
        onClose={() => setModalKey(null)}
        onProfileSaved={showBanner}
        onResetConfirmed={async () => {
          const res = await resetDemo();
          showBanner(
            res.ok
              ? "Demo data restored to starting state."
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
