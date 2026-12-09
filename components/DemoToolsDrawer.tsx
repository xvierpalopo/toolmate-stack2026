"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Wrench,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  ONBOARDING_DONE_KEY,
  useStorageFlag,
} from "@/components/onboardingStorage";

const HIDE_DRAWER_ROUTES = new Set([
  "/",
  "/demo",
  "/signup",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

const HAS_RIGHT_HEADER_ICON = new Set([
  "/home",
  "/bookings",
  "/tech/jobs",
  "/profile",
]);

export function DemoToolsDrawer() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    authUser,
    activeRole,
    setActiveRole,
    bookingStage,
    homeownerProfile,
    technicianProfile,
    expireBookingSla,
    advanceDemoBookingToCompletion,
    resetDemo,
  } = useDemoApp();

  const onboardingDone = useStorageFlag(ONBOARDING_DONE_KEY);
  const [open, setOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Only render in Demo Mode (hidden for real accounts, auth routes, and while Onboarding is open)
  const onboardingActive =
    !onboardingDone && (pathname === "/" || pathname === "/home");
  if (authUser || HIDE_DRAWER_ROUTES.has(pathname) || onboardingActive) {
    return null;
  }

  const hasRightHeaderIcon = HAS_RIGHT_HEADER_ICON.has(pathname);
  const isPaymentRoute =
    pathname === "/checkout" || pathname === "/bookings/quote";

  function handleSimulateInstantPay() {
    setFeedback(null);
    setOpen(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("toolmate:demo-instant-pay"));
    }
  }

  function handleSwitchRole(nextRole: "homeowner" | "technician", href: string) {
    setFeedback(null);
    setActiveRole(nextRole);
    setOpen(false);
    router.push(href);
  }

  async function handleSimulateExpire() {
    if (busyAction) return;
    setBusyAction("expire");
    setFeedback(null);
    const res = await expireBookingSla();
    setBusyAction(null);
    if (!res.ok) {
      setFeedback({
        type: "err",
        text: res.error || "No active waiting booking to expire.",
      });
      return;
    }
    setOpen(false);
    router.push("/bookings/fallback");
  }

  async function handleAdvanceToComplete() {
    if (busyAction) return;
    setBusyAction("complete");
    setFeedback(null);
    const res = await advanceDemoBookingToCompletion();
    setBusyAction(null);
    if (!res.ok) {
      setFeedback({
        type: "err",
        text: res.error || "Unable to prepare completion state.",
      });
      return;
    }
    setOpen(false);
    router.push("/bookings/complete");
  }

  async function handleResetDemo() {
    if (busyAction) return;
    setBusyAction("reset");
    setFeedback(null);
    const res = await resetDemo();
    setBusyAction(null);
    if (!res.ok) {
      setFeedback({
        type: "err",
        text: res.error || "Unable to reset pilot data.",
      });
      return;
    }
    setFeedback({ type: "ok", text: "Depok pilot demo data reset." });
    setTimeout(() => {
      setOpen(false);
      router.push("/home");
    }, 350);
  }

  function jumpTo(href: string, role?: "homeowner" | "technician") {
    setFeedback(null);
    if (role) {
      setActiveRole(role);
    }
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setOpen(true);
        }}
        aria-label="Open Demo Controls"
        title="Demo Controls"
        data-testid="demo-flask-trigger"
        className={`fixed top-[max(2.625rem,calc(env(safe-area-inset-top)+1.125rem))] z-[90] inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#E63E32]/25 bg-[#FEECEB] px-2.5 text-[11.5px] font-bold text-[#E63E32] shadow-sm active:scale-[0.97] transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
          hasRightHeaderIcon
            ? "right-[max(4.25rem,calc((100vw-430px)/2+4.25rem))]"
            : "right-[max(1.25rem,calc((100vw-430px)/2+1.25rem))]"
        }`}
      >
        <FlaskConical size={14} strokeWidth={2} className="shrink-0" />
        <span>Demo</span>
      </button>

      <FloatingBottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Demo Controls"
        subtitle="Pilot simulation shortcuts, hidden for real accounts"
        statusBadge="DEMO MODE"
        ariaLabel="Demo Controls Drawer"
        zIndexClass="z-[100]"
      >
        <div className="space-y-4">
          {feedback && (
            <div
              role={feedback.type === "err" ? "alert" : "status"}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[12px] font-semibold ${
                feedback.type === "err"
                  ? "border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]"
                  : "border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]"
              }`}
            >
              {feedback.type === "err" ? (
                <AlertCircle size={14} strokeWidth={1.85} className="mt-0.5 shrink-0" />
              ) : (
                <CheckCircle2 size={14} strokeWidth={1.85} className="mt-0.5 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Group 1: Switch Role */}
          <section className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wide text-[#6B625E] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <ArrowLeftRight size={12} strokeWidth={1.85} />
                Switch Role
              </span>
              <span className="text-[#302421]">
                Active: {activeRole === "homeowner" ? "Homeowner" : "Technician"}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {isPaymentRoute && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleSimulateInstantPay}
                  className="col-span-2 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#15803D]/30 bg-[#F0FDF4] px-3 text-[12px] font-bold text-[#15803D] active:scale-[0.97] transition-transform duration-150 ease-out disabled:opacity-60"
                >
                  <CreditCard size={14} strokeWidth={2} className="shrink-0" />
                  <span>Simulate Instant Pay</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleSwitchRole("homeowner", "/home")}
                className={`flex h-10 items-center justify-center rounded-xl border px-3 text-[12px] font-bold transition-colors ${
                  activeRole === "homeowner"
                    ? "border-[#302421] bg-[#302421] text-white"
                    : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                }`}
              >
                {homeownerProfile.fullName.split(" ")[0]} (Homeowner)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole("technician", "/tech/jobs")}
                className={`flex h-10 items-center justify-center rounded-xl border px-3 text-[12px] font-bold transition-colors ${
                  activeRole === "technician"
                    ? "border-[#E63E32] bg-[#E63E32] text-white"
                    : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                }`}
              >
                {technicianProfile.fullName} (Tech)
              </button>
            </div>
          </section>

          {/* Group 2: Jump / Simulate Booking Stage */}
          <section className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wide text-[#6B625E] uppercase">
              <span>Jump / Simulate Stage</span>
              <span className="font-semibold text-[#302421] normal-case">
                {bookingStage.replace(/_/g, " ")}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {isPaymentRoute && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleSimulateInstantPay}
                  className="col-span-2 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#15803D]/30 bg-[#F0FDF4] px-3 text-[12px] font-bold text-[#15803D] active:scale-[0.97] transition-transform duration-150 ease-out disabled:opacity-60"
                >
                  <CreditCard size={14} strokeWidth={2} className="shrink-0" />
                  <span>Simulate Instant Pay</span>
                </button>
              )}

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleSimulateExpire}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] disabled:opacity-60"
              >
                <Clock size={13} strokeWidth={1.85} className="shrink-0 text-[#E63E32]" />
                <span>
                  {busyAction === "expire" ? "Expiring..." : "Simulate 15m Timeout"}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => jumpTo("/bookings/quote", "homeowner")}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] disabled:opacity-60"
              >
                <FileText size={13} strokeWidth={1.85} className="shrink-0 text-[#302421]" />
                <span>Quote (08B)</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => jumpTo("/bookings/fallback", "homeowner")}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] disabled:opacity-60"
              >
                <RefreshCw size={13} strokeWidth={1.85} className="shrink-0 text-[#302421]" />
                <span>Rebook (08C)</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleAdvanceToComplete}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#15803D]/30 bg-[#F0FDF4] px-2.5 text-[12px] font-bold text-[#15803D] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <CheckCircle2 size={13} strokeWidth={1.85} className="shrink-0" />
                <span>
                  {busyAction === "complete" ? "Preparing..." : "Done (09)"}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => jumpTo("/tech/active-job", "technician")}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] disabled:opacity-60"
              >
                <Wrench size={13} strokeWidth={1.85} className="shrink-0 text-[#302421]" />
                <span>Tech Active Job</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => jumpTo("/tech/inspection-report", "technician")}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E6E1DE] bg-white px-2.5 text-[12px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] disabled:opacity-60"
              >
                <FileText size={13} strokeWidth={1.85} className="shrink-0 text-[#6B625E]" />
                <span>Handover Report</span>
              </button>
            </div>
          </section>

          {/* Group 3: Reset Pilot Data */}
          <section className="rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3">
            <div className="text-[11px] font-bold tracking-wide text-[#6B625E] uppercase">
              Reset Pilot Data
            </div>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleResetDemo}
              className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E63E32]/30 bg-[#FEECEB] px-4 font-display text-[13px] font-bold text-[#E63E32] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <RotateCcw size={14} strokeWidth={1.9} />
              <span>
                {busyAction === "reset" ? "Resetting Pilot Data..." : "Reset Demo Data"}
              </span>
            </button>
          </section>
        </div>
      </FloatingBottomSheet>
    </>
  );
}
