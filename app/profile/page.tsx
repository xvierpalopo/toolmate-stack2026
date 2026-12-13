"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  ChevronRight,
  Compass,
  Globe,
  HelpCircle,
  Loader2,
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
import { useLanguage } from "@/components/LanguageProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { TechnicianBasePicker } from "@/components/TechnicianBasePicker";
import {
  ProfileModals,
  type ProfileModalKey,
} from "@/components/ProfileModals";
import { PrivacyEthicsModal } from "@/components/PrivacyEthicsModal";
import {
  resetOnboardingAndTour,
  resetTechTour,
} from "@/components/onboardingStorage";
import {
  DEMO_HOMEOWNER_AVATAR,
  DEMO_TECHNICIAN_AVATAR,
  validateAvatarUploadFile,
} from "@/lib/avatars";
import type { TechnicianBaseLocation } from "@/lib/technicianLocation";
import { resolveAcceptsOnlineConsult } from "@/lib/consultDefaults";

export default function ProfilePage() {
  const router = useRouter();
  const { locale, setLocale, t } = useLanguage();
  const {
    authUser,
    activeRole,
    setActiveRole,
    isOnline,
    setIsOnline,
    selectedTechId,
    liveTechnicians,
    homeownerProfile,
    technicianProfile,
    technicianBaseLocation,
    updateTechnicianBaseLocation,
    updateProfileAvatar,
    authFetch,
    payoutAccounts,
    userLocation,
    savedHomeLocation,
    liveGpsActive,
    consentAt,
    recordConsent,
    openLocationModal,
    resetDemo,
    signOut,
  } = useDemoApp();

  const [modalKey, setModalKey] = useState<ProfileModalKey>(null);
  const [ethicsOpen, setEthicsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [baseEditorOpen, setBaseEditorOpen] = useState(false);
  const [draftBase, setDraftBase] = useState<TechnicianBaseLocation>(
    technicianBaseLocation
  );
  const [savingBase, setSavingBase] = useState(false);
  const currentTechRecord =
    liveTechnicians.find((t) => t.id === (authUser?.technicianId || selectedTechId)) ??
    null;
  const [acceptsOnlineConsult, setAcceptsOnlineConsult] = useState<boolean>(() =>
    resolveAcceptsOnlineConsult(
      authUser?.technicianId || selectedTechId,
      currentTechRecord?.verification_profile,
      authUser?.role === "technician" ? Boolean(authUser.isVerified) : true
    )
  );
  const [togglingConsult, setTogglingConsult] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const isTech = activeRole === "technician";
  const activeName = isTech
    ? technicianProfile.fullName
    : homeownerProfile.fullName;
  const activeEmail = isTech ? technicianProfile.email : homeownerProfile.email;
  const activeInitials = getInitials(activeName);
  const activeAvatarUrl = isTech
    ? authUser?.role === "technician" && authUser.avatarUrl
      ? authUser.avatarUrl
      : technicianProfile.avatarUrl || DEMO_TECHNICIAN_AVATAR
    : authUser?.role === "homeowner" && authUser.avatarUrl
      ? authUser.avatarUrl
      : homeownerProfile.avatarUrl || DEMO_HOMEOWNER_AVATAR;

  async function handleAvatarSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || avatarUploading) return;

    setAvatarError(null);
    const check = validateAvatarUploadFile({
      type: file.type,
      size: file.size,
    });
    if (!check.ok) {
      setAvatarError(check.error || "Upload a JPG, PNG, or WebP photo under 5 MB.");
      return;
    }

    setAvatarUploading(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const res = await authFetch("/api/auth/upload-avatar", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { url?: string };
      } | null;

      if (!res.ok || !json?.ok || !json.data?.url) {
        setAvatarError(json?.error || "Unable to upload profile photo right now.");
        return;
      }

      await updateProfileAvatar(json.data.url);
      showBanner("Profile photo updated.");
    } catch {
      setAvatarError("Connection issue while uploading photo. Please try again.");
    } finally {
      setAvatarUploading(false);
    }
  }

  async function handleToggleOnlineConsult() {
    if (togglingConsult) return;
    const nextVal = !acceptsOnlineConsult;
    setTogglingConsult(true);
    try {
      const res = await authFetch("/api/technicians", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technician_id: authUser?.technicianId || selectedTechId,
          accepts_online_consult: nextVal,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        showBanner(
          json?.error || "Unable to update Online Tech Consultant setting."
        );
        return;
      }
      setAcceptsOnlineConsult(nextVal);
      showBanner(
        nextVal
          ? "Online Tech Consultant (Rp 15,000) enabled."
          : "Online Tech Consultant paused."
      );
    } finally {
      setTogglingConsult(false);
    }
  }

  async function handleSaveTechBase() {
    if (savingBase) return;
    setSavingBase(true);
    const res = await updateTechnicianBaseLocation(draftBase);
    setSavingBase(false);
    if (res.ok) {
      setBaseEditorOpen(false);
      showBanner(
        `Work base saved: ${draftBase.areaLabel} (${draftBase.serviceRadiusKm} km radius).`
      );
    }
  }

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
          {t("profile.title")}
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
        {authUser?.role === "technician" && authUser.isVerified === false && (
          <section
            data-testid="tech-under-verification-banner"
            className="flex items-start gap-2.5 rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-left"
          >
            <ShieldCheck
              size={18}
              strokeWidth={1.85}
              className="mt-0.5 shrink-0 text-[var(--warning-fg)]"
            />
            <div className="min-w-0 flex-1">
              <div className="font-display text-[13.5px] font-extrabold text-[var(--warning-title)]">
                {t("profile.underVerificationTitle")}
              </div>
              <p className="mt-0.5 text-[12px] leading-[1.45] text-[var(--text-secondary)]">
                {t("profile.underVerificationBody")}
              </p>
            </div>
          </section>
        )}

        {/* Merged User + Dark Switch Role Card */}
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <section className="p-4">
            <div className="flex items-start gap-3">
              <div className="relative shrink-0">
                <UserAvatar
                  src={activeAvatarUrl}
                  name={activeName}
                  initials={activeInitials}
                  size="xl"
                  tone={isTech ? "dark" : "accent"}
                />
                <input
                  ref={avatarInputRef}
                  id="profile-avatar-upload"
                  data-testid="profile-avatar-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleAvatarSelect(e)}
                  className="sr-only"
                />
                <button
                  type="button"
                  data-testid="profile-change-avatar-btn"
                  disabled={avatarUploading}
                  onClick={() => avatarInputRef.current?.click()}
                  aria-label="Change profile photo"
                  title="Change profile photo"
                  className="tm-tactile absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--bg-card)] bg-[var(--accent-primary)] text-white shadow-xs disabled:opacity-60"
                >
                  {avatarUploading ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : (
                    <Camera size={11} strokeWidth={2.2} />
                  )}
                </button>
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

            {avatarError && (
              <p className="mt-2 text-left text-[11.5px] font-semibold text-[var(--danger-fg)]">
                {avatarError}
              </p>
            )}

            {isTech && (
              <>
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

                <div className="mt-3 flex items-center justify-between border-t border-[var(--border-divider)] pt-3 text-left">
                  <div className="text-[12px]">
                    <span className="font-bold text-[var(--text-primary)]">
                      Online Tech Consultant (Rp 15,000)
                    </span>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Accept paid low-risk remote DIY consults
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    data-testid="profile-online-consult-toggle"
                    aria-checked={acceptsOnlineConsult}
                    disabled={togglingConsult}
                    onClick={() => void handleToggleOnlineConsult()}
                    className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                  >
                    <span
                      className={`relative flex h-5 w-9 items-center rounded-lg p-0.5 transition-colors ${
                        acceptsOnlineConsult ? "bg-[#15803D]" : "bg-[#6B625E]"
                      }`}
                    >
                      <span
                        className={`h-4 w-3.5 rounded-md bg-[var(--bg-card)] transition-transform ${
                          acceptsOnlineConsult ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </span>
                    <span>{acceptsOnlineConsult ? "On" : "Off"}</span>
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Attached Dark Strip: Switch Role (Demo Mode only) */}
          {!authUser && (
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
          )}
        </div>

        {/* Technician Work Base & Service Radius Card */}
        {isTech && (
          <section
            data-testid="tech-work-base-card"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
                  <Compass size={17} strokeWidth={1.85} />
                </span>
                <div>
                  <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                    Work Base &amp; Service Radius
                  </h2>
                  <p className="text-[11.5px] text-[var(--text-secondary)]">
                    {technicianBaseLocation.areaLabel} · Covers up to{" "}
                    <span
                      data-testid="tech-profile-radius-summary"
                      className="font-bold text-[var(--text-primary)]"
                    >
                      {technicianBaseLocation.serviceRadiusKm} km
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="tech-edit-base-btn"
                onClick={() => {
                  setDraftBase(technicianBaseLocation);
                  setBaseEditorOpen((v) => !v);
                }}
                className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {baseEditorOpen ? "Cancel" : "Edit"}
              </button>
            </div>

            {baseEditorOpen && (
              <div className="mt-3.5 space-y-3 border-t border-[var(--border-divider)] pt-3.5">
                <TechnicianBasePicker
                  value={draftBase}
                  onChange={setDraftBase}
                  compact
                />
                <button
                  type="button"
                  data-testid="tech-save-base-btn"
                  disabled={savingBase}
                  onClick={() => void handleSaveTechBase()}
                  className="tm-tactile flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[13.5px] font-bold text-white disabled:opacity-60"
                >
                  {savingBase ? "Saving Work Base..." : "Save Work Base & Radius"}
                </button>
              </div>
            )}
          </section>
        )}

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
                  Multi-tier identity, skill &amp; booking checks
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
            {["KTP ID Check", "Skill Vetted", "Verified Jobs"].map(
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
            onClick={() => openLocationModal("home")}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)]">
              <MapPin size={17} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                <span>Saved Home Location</span>
                {savedHomeLocation && (
                  <span className="rounded border border-[var(--success-border)] bg-[var(--success-bg)] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[var(--success-fg)]">
                    Saved
                  </span>
                )}
              </div>
              <div className="truncate text-[11.5px] text-[var(--text-secondary)]">
                {savedHomeLocation
                  ? `${savedHomeLocation.area} · ${savedHomeLocation.address}`
                  : "Not set yet — tap to pin your home"}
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
                {isTech
                  ? t("profile.payoutAccounts")
                  : t("profile.paymentRefunds")}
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
                {t("profile.privacyTitle")}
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
                {t("profile.helpTitle")}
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
                {isTech
                  ? t("profile.replayTechTour")
                  : t("profile.replayHomeTour")}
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

        {/* Language / Bahasa Settings Card */}
        <section
          data-testid="profile-language-card"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--accent-primary)]">
              <Globe size={18} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                {t("profile.languageTitle")}
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)]">
                {t("profile.languageSubtitle")}
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
            <button
              type="button"
              data-testid="profile-lang-en"
              aria-pressed={locale === "en"}
              onClick={() => {
                setLocale("en");
                showBanner("Language updated to English.");
              }}
              className={`flex h-9 items-center justify-center rounded-lg text-[12px] font-bold transition-colors ${
                locale === "en"
                  ? "bg-[var(--bg-header)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              English
            </button>
            <button
              type="button"
              data-testid="profile-lang-id"
              aria-pressed={locale === "id"}
              onClick={() => {
                setLocale("id");
                showBanner("Bahasa diubah ke Bahasa Indonesia.");
              }}
              className={`flex h-9 items-center justify-center rounded-lg text-[12px] font-bold transition-colors ${
                locale === "id"
                  ? "bg-[var(--bg-header)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Bahasa Indonesia
            </button>
          </div>
        </section>

        {/* Bottom Action Row */}
        <div className={authUser ? "grid grid-cols-1 gap-2.5" : "grid grid-cols-2 gap-2.5"}>
          {!authUser && (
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
              <span>{t("profile.resetDemo")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center font-display text-[13px] font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <LogOut size={14} strokeWidth={1.75} className="shrink-0" />
            <span>{t("profile.signOut")}</span>
          </button>
        </div>
      </div>

      <p className="mt-5 text-center text-[11.5px] font-medium text-[var(--text-secondary)]">
        {t("login.support")}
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
        role={activeRole}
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
