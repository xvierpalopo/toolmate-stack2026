"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { UserAvatar } from "@/components/UserAvatar";
import { useDemoApp } from "@/components/DemoAppProvider";
import { DEFAULT_TECH_RADIUS_KM } from "@/lib/technicianLocation";
import { useLanguage } from "@/components/LanguageProvider";
import { bi, type BilingualText } from "@/lib/i18n";
import {
  localizeExperience,
  localizeSpecialty,
  resolveText,
} from "@/lib/demoLocalization";

const TRADE_KEYS = {
  ac: "service.ac",
  plumbing: "service.plumbing",
  electrical: "service.electrical",
} as const;

export function TechPendingVerificationGate() {
  const router = useRouter();
  const {
    authUser,
    technicianProfile,
    refreshVerificationStatus,
    setActiveRole,
    signOut,
  } = useDemoApp();

  const { t, tr, locale } = useLanguage();
  const [checking, setChecking] = useState(false);
  const [statusNotice, setStatusNotice] = useState<
    string | BilingualText | null
  >(null);

  useEffect(() => {
    if (authUser?.role === "technician" && authUser.isVerified === true) {
      router.replace("/tech/jobs");
    }
  }, [authUser?.isVerified, authUser?.role, router]);

  const displayName =
    authUser?.fullName || technicianProfile.fullName || t("common.roleTechnician");
  const tradeKey = authUser?.tradeCategory
    ? TRADE_KEYS[authUser.tradeCategory as keyof typeof TRADE_KEYS]
    : undefined;
  const tradeLabel = tradeKey
    ? t(tradeKey)
    : authUser?.tradeCategory
      ? localizeSpecialty(locale, authUser.tradeCategory)
      : technicianProfile.specialty
        ? localizeSpecialty(locale, technicianProfile.specialty)
        : t("service.ac");
  const areaLabel = authUser?.serviceArea || "Kukusan, Depok";
  const radiusKm = authUser?.serviceRadiusKm ?? DEFAULT_TECH_RADIUS_KM;
  const rawExperience = authUser?.experienceYears;
  const experienceLabel = rawExperience
    ? locale === "id"
      ? localizeExperience("id", rawExperience)
      : rawExperience
    : tr("Not specified yet", "Belum diisi");
  const rawCert = authUser?.certification;
  const certLabel =
    !rawCert || rawCert === "None"
      ? tr("None provided", "Tidak dilampirkan")
      : rawCert;
  const recommenderLabel =
    authUser?.recommenderName || tr("Submitted for review", "Terkirim untuk ditinjau");
  const isRejected = authUser?.verificationStatus === "REJECTED";
  const rejectionReason = authUser?.rejectionReason || null;

  async function handleRefreshStatus() {
    if (checking) return;
    setChecking(true);
    setStatusNotice(null);
    const res = await refreshVerificationStatus();
    setChecking(false);
    if (res.ok && res.data?.isVerified) {
      setStatusNotice(
        bi(
          "Your technician account is now verified. Opening your dashboard...",
          "Akun teknisi Anda sudah terverifikasi. Membuka dasbor..."
        )
      );
      router.push("/tech/jobs");
      return;
    }
    if (res.ok && res.data?.verificationStatus === "REJECTED") {
      setStatusNotice(
        res.data.rejectionReason
          ? bi(
              `Application rejected by Admin: ${res.data.rejectionReason}`,
              `Pendaftaran ditolak Admin: ${res.data.rejectionReason}`
            )
          : bi(
              "Your technician application was rejected. Review the Admin feedback below.",
              "Pendaftaran teknisi Anda ditolak. Cek catatan Admin di bawah."
            )
      );
      return;
    }
    setStatusNotice(
      res.error ||
        bi(
          "Still under review. ToolMate verifies KTP and community references within 24 hours.",
          "Masih ditinjau. ToolMate memverifikasi KTP dan rekomendasi warga dalam 24 jam."
        )
    );
  }

  async function handleTryDemoVerifiedPro() {
    if (authUser) {
      await signOut();
    }
    setActiveRole("technician");
    router.push("/tech/jobs");
  }

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  return (
    <div
      data-testid="tech-pending-verification-gate"
      data-i18n-native="true"
      className="flex min-h-dvh w-full flex-1 flex-col bg-[var(--bg-canvas)] pb-28"
    >
      {/* Dark Cocoa Header */}
      <header className="w-full bg-[var(--bg-header)] px-5 pt-[max(2.25rem,calc(env(safe-area-inset-top)+1rem))] pb-10 text-white">
        <div className="flex items-center justify-between gap-2">
          <LogoLockup variant="dark" size="sm" />
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
              isRejected
                ? "border-red-400/40 bg-red-500/20 text-red-100"
                : "border-amber-400/30 bg-amber-500/15 text-amber-200"
            }`}
          >
            {isRejected ? (
              <AlertTriangle size={12} strokeWidth={2} />
            ) : (
              <Clock size={12} strokeWidth={2} />
            )}
            <span>
              {isRejected
                ? tr("Application Rejected", "Pendaftaran Ditolak")
                : tr("Pending Review", "Menunggu Tinjauan")}
            </span>
          </span>
        </div>

        <div className="mt-5 flex items-start gap-3 text-left">
          <UserAvatar
            src={authUser?.avatarUrl || technicianProfile.avatarUrl}
            name={displayName}
            size="lg"
            tone="light"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-[#D6CFCB]">
              {tr(`Hi, ${displayName}`, `Halo, ${displayName}`)}
            </p>
            <h1 className="mt-0.5 font-display text-[21px] font-extrabold leading-tight tracking-tight text-white">
              {isRejected
                ? tr("Application Needs Attention", "Pendaftaran Perlu Diperbaiki")
                : tr("Verification Under Review", "Verifikasi Sedang Ditinjau")}
            </h1>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#E6E1DE]">
              {isRejected
                ? tr(
                    "ToolMate Admin could not approve your verification yet. Review the feedback below before re-applying.",
                    "Admin ToolMate belum bisa menyetujui verifikasi Anda. Baca catatan di bawah sebelum mendaftar ulang."
                  )
                : tr(
                    "To keep homeowners safe, new technicians cannot accept bookings or publish live slots until identity and community checks are approved.",
                    "Demi keamanan pemilik rumah, teknisi baru belum bisa menerima pesanan atau membuka jadwal sampai cek identitas dan rekomendasi warga disetujui."
                  )}
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="-mt-5 flex-1 space-y-3.5 px-4">
        {isRejected && (
          <section
            data-testid="tech-rejection-reason-card"
            className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-left"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                size={18}
                strokeWidth={2}
                className="mt-0.5 shrink-0 text-[var(--danger-fg)]"
              />
              <div className="min-w-0">
                <h2 className="font-display text-[14px] font-extrabold text-[var(--danger-title)]">
                  {tr("Admin Rejection Reason", "Alasan Penolakan dari Admin")}
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                  {rejectionReason ||
                    tr(
                      "Your submitted KTP photo or community reference could not be verified. Contact ToolMate Support with clearer documents.",
                      "Foto KTP atau rekomendasi warga yang Anda kirim belum bisa diverifikasi. Hubungi tim bantuan ToolMate dengan dokumen yang lebih jelas."
                    )}
                </p>
              </div>
            </div>
          </section>
        )}
        {/* Verification Progress Checklist */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent-primary)]">
              <ShieldCheck size={16} strokeWidth={1.9} />
            </span>
            <div>
              <h2 className="font-display text-[14.5px] font-extrabold text-[var(--text-primary)]">
                {tr("Verification Steps", "Tahapan Verifikasi")}
              </h2>
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                {tr(
                  "3 steps before your account goes live",
                  "3 langkah sebelum akun Anda aktif"
                )}
              </p>
            </div>
          </div>

          <ol className="mt-3.5 space-y-2.5">
            <li className="flex items-start gap-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2.5">
              <CheckCircle2
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0 text-[var(--success-fg)]"
              />
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                  {tr("Email verified", "Email terverifikasi")}
                </div>
                <div className="text-[11.5px] text-[var(--success-fg)]">
                  {tr(
                    "Completed · Account email confirmed",
                    "Selesai · Email akun sudah dikonfirmasi"
                  )}
                </div>
              </div>
            </li>

            <li
              className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 ${
                isRejected
                  ? "border-[var(--danger-border)] bg-[var(--danger-bg)]"
                  : "border-[var(--warning-border)] bg-[var(--warning-bg-soft)]"
              }`}
            >
              {isRejected ? (
                <AlertTriangle
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-[var(--danger-fg)]"
                />
              ) : (
                <Clock
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-[var(--warning-fg)]"
                />
              )}
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                  {tr(
                    "KTP photo & community reference review",
                    "Peninjauan foto KTP & rekomendasi warga"
                  )}
                </div>
                <div
                  className={`text-[11.5px] ${
                    isRejected
                      ? "text-[var(--danger-title)]"
                      : "text-[var(--warning-fg)]"
                  }`}
                >
                  {isRejected
                    ? tr(
                        "Rejected · Review the Admin note above",
                        "Ditolak · Baca catatan Admin di atas"
                      )
                    : tr(
                        "In progress · Our team is reviewing your documents",
                        "Sedang diproses · Tim kami meninjau dokumen Anda"
                      )}
                </div>
              </div>
            </li>

            <li className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <Wrench
                size={16}
                strokeWidth={1.85}
                className="mt-0.5 shrink-0 text-[var(--text-subtle)]"
              />
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                  {tr("Account activation", "Aktivasi akun")}
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)]">
                  {tr(
                    "Awaiting approval · Unlocks live jobs & schedule slots",
                    "Menunggu persetujuan · Membuka tugas & jadwal kerja"
                  )}
                </div>
              </div>
            </li>
          </ol>
        </section>

        {/* Registration Summary */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <h2 className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
            {tr("Submitted Application", "Data Pendaftaran")}
          </h2>
          <dl className="mt-2.5 divide-y divide-[var(--border-divider)] text-[12.5px]">
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">{t("signup.tradeCategory")}</dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {tradeLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">
                {tr("Work Area", "Area Kerja")}
              </dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {areaLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">
                {tr("Max Service Radius", "Jangkauan Layanan Maksimal")}
              </dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {radiusKm} km
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">{t("signup.experience")}</dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {experienceLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">
                {tr("Certification", "Sertifikat")}
              </dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {certLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">
                {tr("Recommender", "Pemberi Rekomendasi")}
              </dt>
              <dd className="truncate font-bold text-[var(--text-primary)]">
                {recommenderLabel}
              </dd>
            </div>
          </dl>
        </section>

        {statusNotice && (
          <div
            role="status"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-left text-[12px] font-semibold text-[var(--text-primary)]"
          >
            {resolveText(locale, statusNotice)}
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleRefreshStatus()}
            className="tm-tactile flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              strokeWidth={2}
              className={checking ? "animate-spin shrink-0" : "shrink-0"}
            />
            <span>
              {checking
                ? tr("Checking Status...", "Memeriksa Status...")
                : tr("Reload Status", "Muat Ulang Status")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleTryDemoVerifiedPro()}
            className="tm-tactile flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <Sparkles
              size={14}
              strokeWidth={1.85}
              className="shrink-0 text-[var(--accent-primary)]"
            />
            <span>
              {tr(
                "Try Instant Demo (Verified Pro)",
                "Coba Demo Instan (Teknisi Terverifikasi)"
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-[13px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <LogOut size={14} strokeWidth={1.85} />
            <span>{t("profile.signOut")}</span>
          </button>
        </div>
      </main>
    </div>
  );
}
