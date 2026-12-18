"use client";

import React, { useEffect, useRef, useState } from "react";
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
import { OrderHistoryAndReceiptSection } from "@/components/OrderHistoryAndReceiptSection";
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
import { bi, type BilingualText } from "@/lib/i18n";
import { localizeSpecialty, resolveText } from "@/lib/demoLocalization";

export default function ProfilePage() {
  const router = useRouter();
  const { locale, setLocale, t, tr } = useLanguage();
  const {
    authUser,
    activeRole,
    activeBookingId,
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
    refreshBookings,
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
  const [toastMessage, setToastMessage] = useState<
    string | BilingualText | null
  >(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | BilingualText | null>(
    null
  );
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

  useEffect(() => {
    void refreshBookings(activeRole, { silent: true });
  }, [activeRole, refreshBookings]);

  const isTech = activeRole === "technician";
  const resolvedTechRating =
    typeof currentTechRecord?.rating === "number"
      ? currentTechRecord.rating
      : 4.9;
  const resolvedTechJobs =
    typeof currentTechRecord?.jobs_count === "number"
      ? currentTechRecord.jobs_count
      : 42;
  const resolvedTechArea =
    currentTechRecord?.area || technicianBaseLocation.areaLabel || "Margonda, Depok";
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
      setAvatarError(
        bi(
          check.error || "Upload a JPG, PNG, or WebP photo under 5 MB.",
          "Unggah foto JPG, PNG, atau WebP di bawah 5 MB."
        )
      );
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
        setAvatarError(
          json?.error ||
            bi(
              "Unable to upload profile photo right now.",
              "Foto profil belum bisa diunggah sekarang."
            )
        );
        return;
      }

      await updateProfileAvatar(json.data.url);
      showBanner(bi("Profile photo updated.", "Foto profil diperbarui."));
    } catch {
      setAvatarError(
        bi(
          "Connection issue while uploading photo. Please try again.",
          "Koneksi terganggu saat mengunggah foto. Silakan coba lagi."
        )
      );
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
          json?.error ||
            bi(
              "Unable to update Online Tech Consultant setting.",
              "Pengaturan Konsultan Teknis Online belum bisa diperbarui."
            )
        );
        return;
      }
      setAcceptsOnlineConsult(nextVal);
      showBanner(
        nextVal
          ? bi(
              "Online Tech Consultant (Rp 15,000) enabled.",
              "Konsultan Teknis Online (Rp 15.000) diaktifkan."
            )
          : bi(
              "Online Tech Consultant paused.",
              "Konsultan Teknis Online dijeda."
            )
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
        bi(
          `Work base saved: ${draftBase.areaLabel} (${draftBase.serviceRadiusKm} km radius).`,
          `Area kerja tersimpan: ${draftBase.areaLabel} (jangkauan ${draftBase.serviceRadiusKm} km).`
        )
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

  function showBanner(msg: string | BilingualText) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  return (
    <div
      data-i18n-native="true"
      className="flex w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(3rem,calc(env(safe-area-inset-top)+1.5rem))] pb-24"
    >
      {/* Header: same row height as the Demo pill offset so neither touches the status bar */}
      <header className="flex min-h-10 items-center justify-between gap-3 pr-0">
        <h1 className="font-display text-[22px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {t("profile.title")}
        </h1>
        <button
          type="button"
          data-testid="profile-settings-btn"
          onClick={() => setModalKey("preferences")}
          title={tr("Settings", "Pengaturan")}
          aria-label={tr("Open settings", "Buka pengaturan")}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <SlidersHorizontal size={15} strokeWidth={1.85} className="shrink-0" />
          <span>{tr("Settings", "Atur")}</span>
        </button>
      </header>

      {toastMessage && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-[var(--success-fg)]"
        >
          <CheckCircle2 size={15} strokeWidth={1.75} className="shrink-0" />
          <span>{resolveText(locale, toastMessage)}</span>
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
                  aria-label={tr("Change profile photo", "Ganti foto profil")}
                  title={tr("Change profile photo", "Ganti foto profil")}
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
                    {isTech ? t("common.roleTechnician") : t("common.roleHomeowner")}
                  </span>
                  {isTech && (authUser?.isVerified ?? true) && (
                    <span
                      data-testid="profile-tech-verified-badge"
                      className="rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--success-fg)]"
                    >
                      {tr("3-Tier Verified", "Terverifikasi 3 Tahap")}
                    </span>
                  )}
                  {!authUser && (
                    <span
                      data-testid="profile-demo-account-badge"
                      className="rounded-md border border-[var(--accent-border)] bg-[var(--accent-tint)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-primary)]"
                    >
                      {tr("Demo Account", "Akun Demo")}
                    </span>
                  )}
                </div>

                {isTech ? (
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[var(--text-secondary)]">
                    <span>
                      {localizeSpecialty(locale, technicianProfile.specialty)} ·{" "}
                      {resolvedTechArea}
                    </span>
                    <span
                      data-testid="profile-tech-rating"
                      className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-[var(--text-primary)]"
                    >
                      <Star
                        size={12}
                        strokeWidth={1.65}
                        className="shrink-0 fill-[#F59E0B] text-[#F59E0B]"
                      />
                      <span>
                        {resolvedTechRating.toLocaleString(
                          locale === "id" ? "id-ID" : "en-US",
                          { minimumFractionDigits: 1, maximumFractionDigits: 1 }
                        )}{" "}
                        ({t("common.jobsCount", { count: resolvedTechJobs })})
                      </span>
                    </span>
                  </div>
                ) : (
                  <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                    {tr("Renter", "Penyewa")} · {userLocation.area}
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
                aria-label={tr("Edit profile", "Ubah profil")}
                title={tr("Edit Profile", "Ubah Profil")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <Pencil size={15} strokeWidth={1.75} />
              </button>
            </div>

            {avatarError && (
              <p className="mt-2 text-left text-[11.5px] font-semibold text-[var(--danger-fg)]">
                {resolveText(locale, avatarError)}
              </p>
            )}

            {isTech && (
              <>
                <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[var(--border-divider)] pt-3 text-left">
                  <div className="min-w-0 text-[12px]">
                    <span className="font-bold text-[var(--text-primary)]">
                      {tr("Accepting New Jobs", "Status Terima Pesanan")}
                    </span>
                    <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                      {tr(
                        "Turn off to pause all new bookings",
                        "Matikan jika sedang tidak terima pesanan baru"
                      )}
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--text-subtle)]">
                      {tr(
                        "For specific dates, set Day Off in Schedule",
                        "Untuk libur tanggal tertentu, atur di menu Jadwal"
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    data-testid="profile-accepting-jobs-toggle"
                    aria-checked={isOnline}
                    onClick={() => {
                      const nextOnline = !isOnline;
                      setIsOnline(nextOnline);
                      showBanner(
                        nextOnline
                          ? bi(
                              "You are accepting new bookings again.",
                              "Anda kembali menerima pesanan baru."
                            )
                          : bi(
                              "All new bookings paused. Use Schedule for specific days off.",
                              "Semua pesanan baru dijeda. Untuk libur per tanggal, atur di Jadwal."
                            )
                      );
                    }}
                    className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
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
                    <span>
                      {isOnline
                        ? tr("Active", "Aktif")
                        : tr("Paused", "Dijeda")}
                    </span>
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border-divider)] pt-3 text-left">
                  <div className="min-w-0 text-[12px]">
                    <span className="font-bold text-[var(--text-primary)]">
                      {t("service.onlineConsultName")} ({t("service.onlineConsultPrice")})
                    </span>
                    <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                      {tr(
                        "Help homeowners via chat before a visit",
                        "Bantu jawab keluhan ringan lewat chat"
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    data-testid="profile-online-consult-toggle"
                    aria-checked={acceptsOnlineConsult}
                    disabled={togglingConsult}
                    onClick={() => void handleToggleOnlineConsult()}
                    className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[12px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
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
                    <span>
                      {acceptsOnlineConsult ? t("common.on") : t("common.off")}
                    </span>
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Attached Dark Strip: Switch Role (Demo Mode only) */}
          {!authUser && (
            <section className="flex items-center justify-between gap-3 bg-[var(--bg-header)] px-4 py-3 text-left">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="min-w-0">
                  <div className="font-display text-[13.5px] font-bold text-white">
                    {tr("Switch Role", "Ganti Peran")}
                  </div>
                  <p className="text-[11.5px] text-[#D6CFCB]">
                    {t("common.currentRole", {
                      role: isTech
                        ? t("common.roleTechnician")
                        : t("common.roleHomeowner"),
                    })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSwitchRole}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-center font-display text-[12.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <ArrowLeftRight size={14} strokeWidth={2} aria-hidden="true" />
                <span>
                  {isTech
                    ? tr("Switch to Homeowner", "Beralih ke Pemilik Rumah")
                    : tr("Switch to Technician", "Beralih ke Teknisi")}
                </span>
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
                    {t("profile.workBaseTitle")}
                  </h2>
                  <p className="text-[11.5px] text-[var(--text-secondary)]">
                    {technicianBaseLocation.areaLabel} ·{" "}
                    <span
                      data-testid="tech-profile-radius-summary"
                      className="font-bold text-[var(--text-primary)]"
                    >
                      {t("profile.coverageUpTo", {
                        km: technicianBaseLocation.serviceRadiusKm,
                      })}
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
                {baseEditorOpen ? t("common.cancel") : tr("Edit", "Ubah")}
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
                  {savingBase
                    ? tr("Saving Work Base...", "Menyimpan Area Kerja...")
                    : tr("Save Work Base & Radius", "Simpan Area Kerja & Jangkauan")}
                </button>
              </div>
            )}
          </section>
        )}

        {/* Transaction / Earnings History Summary */}
        <OrderHistoryAndReceiptSection
          role={isTech ? "technician" : "homeowner"}
          activeBookingId={activeBookingId}
          compact
        />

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
                  {isTech
                    ? tr("Verified Standards", "Standar Verifikasi")
                    : tr("Verified Technician Guarantee", "Jaminan Teknisi Terverifikasi")}
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  {tr(
                    "Multi-tier identity, skill & booking checks",
                    "Cek berlapis untuk identitas, keahlian & pesanan"
                  )}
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
            {[
              tr("KTP ID Check", "Cek KTP"),
              tr("Skill Vetted", "Keahlian Teruji"),
              tr("Verified Jobs", "Tugas Terverifikasi"),
            ].map(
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
                {tr("Payment Protection", "Perlindungan Pembayaran")}
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)]">
                {tr(
                  "Repair payment held until you approve",
                  "Biaya perbaikan ditahan sampai Anda setuju"
                )}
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
                <span>{tr("Saved Home Location", "Lokasi Rumah Tersimpan")}</span>
                {savedHomeLocation && (
                  <span className="rounded border border-[var(--success-border)] bg-[var(--success-bg)] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[var(--success-fg)]">
                    {tr("Saved", "Tersimpan")}
                  </span>
                )}
              </div>
              <div className="break-words text-[11.5px] text-[var(--text-secondary)]">
                {savedHomeLocation
                  ? `${savedHomeLocation.area} · ${savedHomeLocation.address}`
                  : tr(
                      "Not set yet — tap to pin your home",
                      "Belum diatur — ketuk untuk menandai rumah"
                    )}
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
                  : tr("QRIS Instant & Virtual Account", "QRIS Instan & Virtual Account")}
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
                  ? tr(
                      "Consent recorded · Location & data controls",
                      "Persetujuan tercatat · Atur lokasi & data"
                    )
                  : tr(
                      "Review consent · Location & data controls",
                      "Tinjau persetujuan · Atur lokasi & data"
                    )}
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
                {tr(
                  "Report an issue or contact support",
                  "Laporkan masalah atau hubungi tim bantuan"
                )}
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
                  ? tr(
                      "Preview 3-step technician workflow guide",
                      "Lihat lagi panduan 3 langkah kerja teknisi"
                    )
                  : tr(
                      "Preview first-time onboarding and home tour",
                      "Lihat lagi panduan awal dan tur beranda"
                    )}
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
                showBanner(
                  bi("Language updated to English.", "Bahasa diubah ke English.")
                );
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
                showBanner(
                  bi(
                    "Language updated to Bahasa Indonesia.",
                    "Bahasa diubah ke Bahasa Indonesia."
                  )
                );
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
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-center font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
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
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-center font-display text-[13px] font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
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
        onOpenEditProfile={() => setModalKey("edit_profile")}
        onOpenWorkBase={
          isTech
            ? () => {
                setModalKey(null);
                setDraftBase(technicianBaseLocation);
                setBaseEditorOpen(true);
                window.setTimeout(() => {
                  document
                    .querySelector('[data-testid="tech-work-base-card"]')
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 120);
              }
            : undefined
        }
        onResetConfirmed={async () => {
          const res = await resetDemo();
          showBanner(
            res.ok
              ? bi(
                  "Demo data restored to starting state.",
                  "Data demo sudah kembali ke kondisi awal."
                )
              : res.error ||
                  bi("Unable to reset demo data.", "Data demo belum bisa diatur ulang.")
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
          showBanner(
            bi(
              "Privacy & Data Ethics consent recorded.",
              "Persetujuan Privasi & Etika Data tercatat."
            )
          );
        }}
        consentAt={consentAt}
        liveGpsActive={liveGpsActive}
        locationArea={userLocation.area}
      />
    </div>
  );
}
