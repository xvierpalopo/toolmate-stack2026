"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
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
import { LanguageTogglePill } from "@/components/LanguageTogglePill";
import { useLanguage } from "@/components/LanguageProvider";
import { useDemoApp } from "@/components/DemoAppProvider";
import { localizeMessage, localizeSpecialty } from "@/lib/demoLocalization";

export default function DemoRoleSelectorPage() {
  const router = useRouter();
  const { authUser, signOut, setActiveRole, resetDemo, consentAt, recordConsent } =
    useDemoApp();
  const { t, tr, locale } = useLanguage();
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<
    { ok: true } | { ok: false; error?: string } | null
  >(null);
  const toastMsg = !toast
    ? null
    : toast.ok
      ? tr(
          "Demo data restored to starting state.",
          "Data demo sudah kembali ke kondisi awal."
        )
      : toast.error
        ? localizeMessage(locale, toast.error)
        : tr("Unable to reset demo data.", "Data demo belum bisa diatur ulang.");

  useEffect(() => {
    if (!authUser) return;
    try {
      window.sessionStorage.setItem("toolmate_tech_tour_demo_suppress", "1");
    } catch {
      // Ignore storage errors
    }
    void signOut();
  }, [authUser, signOut]);

  async function enterHomeowner() {
    if (authUser) {
      await signOut();
    }
    try {
      window.sessionStorage.setItem("toolmate_tech_tour_demo_suppress", "1");
    } catch {
      // Ignore storage errors
    }
    if (!consentAt) recordConsent();
    setActiveRole("homeowner");
    router.push("/home");
  }

  async function enterTechnician() {
    if (authUser) {
      await signOut();
    }
    try {
      window.sessionStorage.setItem("toolmate_tech_tour_demo_suppress", "1");
    } catch {
      // Ignore storage errors
    }
    if (!consentAt) recordConsent();
    setActiveRole("technician");
    router.push("/tech/jobs");
  }

  async function handleResetDemo() {
    if (resetting) return;
    setResetting(true);
    setToast(null);
    const res = await resetDemo();
    setResetting(false);
    setToast(res.ok ? { ok: true } : { ok: false, error: res.error });
  }

  return (
    <div data-i18n-native="true" className="flex min-h-dvh w-full flex-1 flex-col bg-[var(--bg-canvas)] px-5 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.75rem))] pb-8">
      {/* Top Bar */}
      <header className="relative flex min-h-[40px] items-center justify-center">
        <Link
          href="/"
          aria-label={tr("Back to sign in", "Kembali ke halaman masuk")}
          className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </Link>
        <LogoLockup variant="light" size="sm" />
        <div className="absolute right-0">
          <LanguageTogglePill variant="light" />
        </div>
      </header>

      {/* Title */}
      <div className="mt-6 text-left">
        <h1 className="font-display text-[22px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {t("demo.title")}
        </h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          {t("demo.subtitle")}
        </p>
      </div>

      {toastMsg && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-[var(--success-fg)]"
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
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)]">
              <Home size={20} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-[16px] font-extrabold text-[var(--text-primary)]">
                {t("demo.homeowner")}
              </div>
              <div className="truncate text-[12.5px] text-[var(--text-secondary)]">
                Rani · Kukusan, Depok
              </div>
            </div>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
            <ArrowRight size={18} strokeWidth={2} />
          </span>
        </button>

        <button
          type="button"
          onClick={enterTechnician}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-header)] text-white">
              <Wrench size={20} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-[16px] font-extrabold text-[var(--text-primary)]">
                {t("demo.technician")}
              </div>
              <div className="truncate text-[12.5px] text-[var(--text-secondary)]">
                Pak Budi · {localizeSpecialty(locale, "AC Specialist")}
              </div>
            </div>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-header)] text-white">
            <ArrowRight size={18} strokeWidth={2} />
          </span>
        </button>
      </div>

      {/* Mascot */}
      <div className="mx-auto my-auto py-4">
        <Image
          src="/mascot/handy-happy.png"
          alt={tr("Handy mascot", "Maskot Handy")}
          width={144}
          height={144}
          loading="eager"
          unoptimized
          className="h-36 w-36 object-contain select-none"
        />
      </div>

      {/* Calm Secondary Reset & Support */}
      <footer className="mt-auto flex flex-col items-center gap-1.5 pt-2">
        <button
          type="button"
          disabled={resetting}
          onClick={handleResetDemo}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
        >
          <RotateCcw size={13} strokeWidth={1.75} className="shrink-0" />
          <span>{resetting ? t("demo.resetting") : t("demo.reset")}</span>
        </button>
        <p className="text-center text-[11.5px] font-medium text-[var(--text-secondary)]">
          {t("login.support")}
        </p>
      </footer>
    </div>
  );
}
