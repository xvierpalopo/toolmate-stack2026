"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  Home,
  RotateCcw,
  Wrench,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import {
  useDemoApp,
  type DemoTargetStage,
} from "@/components/DemoAppProvider";
import {
  ONBOARDING_DONE_KEY,
  TECH_TOUR_DONE_KEY,
  TOUR_DONE_KEY,
  isTechTourDemoSuppressed,
  suppressTechTourForDemoJump,
  useStorageFlag,
} from "@/components/onboardingStorage";

const HIDE_DRAWER_ROUTES = new Set([
  "/",
  "/demo",
  "/signup",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-email",
  "/tech/pending-verification",
]);

const HAS_RIGHT_HEADER_ICON = new Set([
  "/home",
  "/bookings",
  "/tech/jobs",
  "/profile",
]);

interface DemoShortcutItem {
  id: string;
  label: string;
  routeHint: string;
  href: string;
  target: DemoTargetStage;
}

const HOMEOWNER_FLOW_SHORTCUTS: DemoShortcutItem[] = [
  {
    id: "ho-online-consult",
    label: "0. Online Tech Consult (Low Risk)",
    routeHint: "/diagnosis",
    href: "/diagnosis",
    target: "online_consult",
  },
  {
    id: "ho-waiting",
    label: "1. Waiting for Match",
    routeHint: "/bookings",
    href: "/bookings",
    target: "waiting_tech",
  },
  {
    id: "ho-timeout",
    label: "2. 15m Timeout Fallback",
    routeHint: "/bookings/fallback",
    href: "/bookings/fallback",
    target: "timeout_fallback",
  },
  {
    id: "ho-accepted",
    label: "3. Tech Accepted & En Route",
    routeHint: "/bookings",
    href: "/bookings",
    target: "accepted",
  },
  {
    id: "ho-quote",
    label: "4. Itemized Quote Received (Pay Stage 2)",
    routeHint: "/bookings/quote",
    href: "/bookings/quote",
    target: "quote_sent",
  },
  {
    id: "ho-handover-review",
    label: "4b. Handover Report Review",
    routeHint: "/bookings/handover",
    href: "/bookings/handover",
    target: "handover_review",
  },
  {
    id: "ho-complete",
    label: "5. Repair Done (Confirm & Rate)",
    routeHint: "/bookings/complete",
    href: "/bookings/complete",
    target: "pending_confirmation",
  },
  {
    id: "ho-disputed",
    label: "6. Disputed Case (Mediation & Chat)",
    routeHint: "/bookings/complete",
    href: "/bookings/complete",
    target: "disputed",
  },
];

const TECHNICIAN_FLOW_SHORTCUTS: DemoShortcutItem[] = [
  {
    id: "tech-incoming",
    label: "1. Incoming Job",
    routeHint: "/tech/jobs",
    href: "/tech/jobs",
    target: "waiting_tech",
  },
  {
    id: "tech-quote",
    label: "2. Send Itemized Quote",
    routeHint: "/tech/active-job",
    href: "/tech/active-job",
    target: "accepted",
  },
  {
    id: "tech-handover",
    label: "3. Inspection Handover Report",
    routeHint: "/tech/inspection-report",
    href: "/tech/inspection-report",
    target: "declined_report",
  },
  {
    id: "tech-active",
    label: "4. Active Repair & Mark Done",
    routeHint: "/tech/active-job",
    href: "/tech/active-job",
    target: "in_progress",
  },
];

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
    quickChatOpen,
    onlineConsultOpen,
    locationModalOpen,
    blockingOverlayCount,
    prepareDemoStage,
    resetDemo,
  } = useDemoApp();

  const onboardingDone = useStorageFlag(ONBOARDING_DONE_KEY);
  const tourDone = useStorageFlag(TOUR_DONE_KEY);
  const techTourDone = useStorageFlag(TECH_TOUR_DONE_KEY);
  const [open, setOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setOpen(false);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, activeRole]);

  const onboardingActive =
    !onboardingDone && (pathname === "/" || pathname === "/home");
  const homeTourActive =
    pathname === "/home" && onboardingDone && !tourDone;
  const techTourActive =
    pathname === "/tech/jobs" &&
    activeRole === "technician" &&
    !techTourDone &&
    !isTechTourDemoSuppressed();
  if (
    authUser ||
    pathname.startsWith("/admin") ||
    HIDE_DRAWER_ROUTES.has(pathname) ||
    onboardingActive ||
    homeTourActive ||
    techTourActive
  ) {
    return null;
  }

  const hasRightHeaderIcon = HAS_RIGHT_HEADER_ICON.has(pathname);
  const isPaymentRoute =
    pathname === "/checkout" || pathname === "/bookings/quote";
  const nonMidtransOverlayOpen =
    quickChatOpen ||
    onlineConsultOpen ||
    locationModalOpen ||
    blockingOverlayCount > 0;
  const pillZIndexClass =
    isPaymentRoute && !nonMidtransOverlayOpen ? "z-[90]" : "z-[55]";

  function handleSimulateInstantPay() {
    setFeedback(null);
    setOpen(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("toolmate:demo-instant-pay"));
    }
  }

  function handleSwitchRole(nextRole: "homeowner" | "technician", href: string) {
    setFeedback(null);
    if (nextRole === "technician") {
      suppressTechTourForDemoJump();
    }
    setActiveRole(nextRole);
    setOpen(false);
    router.push(href);
  }

  async function handleRunFlowShortcut(
    item: DemoShortcutItem,
    role: "homeowner" | "technician"
  ) {
    if (busyAction) return;
    setBusyAction(item.id);
    setFeedback(null);
    if (role === "technician") {
      suppressTechTourForDemoJump();
    }
    const res = await prepareDemoStage(item.target, role);
    setBusyAction(null);
    if (!res.ok) {
      setFeedback({
        type: "err",
        text: res.error || "Unable to prepare this demo stage right now.",
      });
      return;
    }
    setActiveRole(role);
    setOpen(false);
    router.push(item.href);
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
        className={`${
          isPaymentRoute
            ? "fixed right-[max(1.25rem,calc((100vw-var(--tm-shell-w))/2+1.25rem))]"
            : hasRightHeaderIcon
              ? "absolute right-[4.25rem]"
              : "absolute right-5"
        } top-[max(2.625rem,calc(env(safe-area-inset-top)+1.125rem))] ${pillZIndexClass} inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 text-[11.5px] font-bold text-[var(--accent-primary)] shadow-sm active:scale-[0.97] transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]`}
      >
        <FlaskConical size={14} strokeWidth={2} className="shrink-0" />
        <span>Demo</span>
      </button>

      <FloatingBottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Demo Controls"
        subtitle="Pilot simulation shortcuts, hidden for real accounts"
        ariaLabel="Demo Controls Drawer"
        zIndexClass="z-[100]"
      >
        <div className="space-y-4">
          {feedback && (
            <div
              role={feedback.type === "err" ? "alert" : "status"}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[12px] font-semibold ${
                feedback.type === "err"
                  ? "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                  : "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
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
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wide text-[var(--text-secondary)] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <ArrowLeftRight size={12} strokeWidth={1.85} />
                Switch Role
              </span>
              <span className="text-[var(--text-primary)]">
                Active: {activeRole === "homeowner" ? "Homeowner" : "Technician"}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSwitchRole("homeowner", "/home")}
                className={`flex h-10 items-center justify-center rounded-xl border px-3 text-[12px] font-bold transition-colors ${
                  activeRole === "homeowner"
                    ? "border-[var(--bg-inverse)] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {homeownerProfile.fullName.split(" ")[0]} (Homeowner)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole("technician", "/tech/jobs")}
                className={`flex h-10 items-center justify-center rounded-xl border px-3 text-[12px] font-bold transition-colors ${
                  activeRole === "technician"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {technicianProfile.fullName} (Tech)
              </button>
            </div>
          </section>

          {isPaymentRoute && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSimulateInstantPay}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 text-[12px] font-bold text-[var(--success-fg)] active:scale-[0.97] transition-transform duration-150 ease-out disabled:opacity-60"
            >
              <CreditCard size={14} strokeWidth={2} className="shrink-0" />
              <span>Simulate Instant Pay</span>
            </button>
          )}

          {/* Group 2A: Homeowner Flow */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wide text-[var(--text-secondary)] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <Home size={12} strokeWidth={1.85} />
                Homeowner Flow
              </span>
              <span className="font-semibold text-[var(--text-primary)] normal-case">
                {bookingStage.replace(/_/g, " ")}
              </span>
            </div>

            <div className="mt-2.5 space-y-1.5">
              {HOMEOWNER_FLOW_SHORTCUTS.map((item) => {
                const isBusy = busyAction === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRunFlowShortcut(item, "homeowner")}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                  >
                    <span className="min-w-0 truncate text-[12px] font-bold text-[var(--text-primary)]">
                      {isBusy ? "Preparing stage..." : item.label}
                    </span>
                    <span className="shrink-0 font-mono text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      {item.routeHint}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Group 2B: Technician Flow (Pak Budi) */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wide text-[var(--text-secondary)] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <Wrench size={12} strokeWidth={1.85} />
                Technician Flow ({technicianProfile.fullName})
              </span>
              <span className="font-semibold text-[var(--text-secondary)] normal-case">
                Auto-switch
              </span>
            </div>

            <div className="mt-2.5 space-y-1.5">
              {TECHNICIAN_FLOW_SHORTCUTS.map((item) => {
                const isBusy = busyAction === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRunFlowShortcut(item, "technician")}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                  >
                    <span className="min-w-0 truncate text-[12px] font-bold text-[var(--text-primary)]">
                      {isBusy ? "Preparing stage..." : item.label}
                    </span>
                    <span className="shrink-0 font-mono text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      {item.routeHint}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Group 3: Reset Pilot Data */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <div className="text-[11px] font-bold tracking-wide text-[var(--text-secondary)] uppercase">
              Reset Pilot Data
            </div>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleResetDemo}
              className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 font-display text-[13px] font-bold text-[var(--accent-primary)] transition-opacity hover:opacity-90 disabled:opacity-60"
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
