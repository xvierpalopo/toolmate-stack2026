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

const TRADE_LABELS: Record<string, string> = {
  ac: "AC Repair",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

export function TechPendingVerificationGate() {
  const router = useRouter();
  const {
    authUser,
    technicianProfile,
    refreshVerificationStatus,
    setActiveRole,
    signOut,
  } = useDemoApp();

  const [checking, setChecking] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authUser?.role === "technician" && authUser.isVerified === true) {
      router.replace("/tech/jobs");
    }
  }, [authUser?.isVerified, authUser?.role, router]);

  const displayName = authUser?.fullName || technicianProfile.fullName || "Technician";
  const tradeLabel = authUser?.tradeCategory
    ? TRADE_LABELS[authUser.tradeCategory] || authUser.tradeCategory
    : technicianProfile.specialty || "AC Repair";
  const areaLabel = authUser?.serviceArea || "Kukusan, Depok";
  const radiusKm = authUser?.serviceRadiusKm ?? DEFAULT_TECH_RADIUS_KM;
  const experienceLabel = authUser?.experienceYears || "Submitted";
  const certLabel = authUser?.certification || "None provided";
  const recommenderLabel = authUser?.recommenderName || "Submitted for review";
  const isRejected = authUser?.verificationStatus === "REJECTED";
  const rejectionReason = authUser?.rejectionReason || null;

  async function handleRefreshStatus() {
    if (checking) return;
    setChecking(true);
    setStatusNotice(null);
    const res = await refreshVerificationStatus();
    setChecking(false);
    if (res.ok && res.data?.isVerified) {
      setStatusNotice("Your technician account is now verified. Opening your dashboard...");
      router.push("/tech/jobs");
      return;
    }
    if (res.ok && res.data?.verificationStatus === "REJECTED") {
      setStatusNotice(
        res.data.rejectionReason
          ? `Application rejected by Admin: ${res.data.rejectionReason}`
          : "Your technician application was rejected. Review the Admin feedback below."
      );
      return;
    }
    setStatusNotice(
      res.error ||
        "Still under review. ToolMate verifies KTP and community references within 24 hours."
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
            <span>{isRejected ? "Application Rejected" : "Pending Review"}</span>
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
              Hi, {displayName}
            </p>
            <h1 className="mt-0.5 font-display text-[21px] font-extrabold leading-tight tracking-tight text-white">
              {isRejected
                ? "Application Needs Attention"
                : "Verification Under Review"}
            </h1>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#E6E1DE]">
              {isRejected
                ? "ToolMate Admin could not approve your verification yet. Review the feedback below before re-applying."
                : "To keep homeowners safe, new technicians cannot accept bookings or publish live slots until identity and community checks are approved."}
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
                  Admin Rejection Reason
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                  {rejectionReason ||
                    "Your submitted KTP photo or community reference could not be verified. Contact ToolMate Support with clearer documents."}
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
                Verification Checklist
              </h2>
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                3 steps before your account goes live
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
                  Email verified
                </div>
                <div className="text-[11.5px] text-[var(--success-fg)]">
                  Completed · Account email confirmed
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
                  KTP photo &amp; community reference review
                </div>
                <div
                  className={`text-[11.5px] ${
                    isRejected
                      ? "text-[var(--danger-title)]"
                      : "text-[var(--warning-fg)]"
                  }`}
                >
                  {isRejected
                    ? "Rejected · Review the Admin note above"
                    : "In progress · Our team is reviewing your documents"}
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
                  Account activation
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)]">
                  Awaiting approval · Unlocks live jobs &amp; schedule slots
                </div>
              </div>
            </li>
          </ol>
        </section>

        {/* Registration Summary */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
          <h2 className="font-display text-[14px] font-extrabold text-[var(--text-primary)]">
            Submitted Application
          </h2>
          <dl className="mt-2.5 divide-y divide-[var(--border-divider)] text-[12.5px]">
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">Trade Category</dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {tradeLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">Base Area</dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {areaLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">
                Max Service Radius
              </dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {radiusKm} km
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">Experience</dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {experienceLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">Certification</dt>
              <dd className="font-bold text-[var(--text-primary)]">
                {certLabel}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">Recommender</dt>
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
            {statusNotice}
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
            <span>{checking ? "Checking Status..." : "Refresh Status"}</span>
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
            <span>Try Instant Demo (Verified Pro)</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-[13px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <LogOut size={14} strokeWidth={1.85} />
            <span>Sign Out</span>
          </button>
        </div>
      </main>
    </div>
  );
}
