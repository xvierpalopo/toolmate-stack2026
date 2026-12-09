"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  Camera,
  CheckCircle2,
  LocateFixed,
  Lock,
  MapPin,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import { LogoLockup } from "@/components/LogoLockup";
import { LocationMiniMap } from "@/components/LocationMiniMap";
import {
  DEPOK_SERVICE_AREAS,
  isAddressFarFromGps,
  type DepokServiceAreaPreset,
} from "@/components/depokAreaGuard";
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  ONBOARDING_DONE_KEY,
  setStorageFlag,
  useStorageFlag,
} from "@/components/onboardingStorage";
import {
  isOutsideDepokPilotCoords,
  reverseGeocodeNominatim,
} from "@/lib/geo";

interface ScatteredToolSpec {
  id: string;
  src: string;
  alt: string;
  size: number;
  x: number;
  y: number;
  rot: number;
  opacity: number;
  dur: string;
  delay: string;
  dx: number;
  dy: number;
}

const SCATTERED_TOOLS: ScatteredToolSpec[] = [
  {
    id: "pipe-wrench-lg",
    src: "/assets/tools/pipe-wrench.png",
    alt: "Pipe wrench",
    size: 52,
    x: -108,
    y: -76,
    rot: -18,
    opacity: 0.95,
    dur: "7.4s",
    delay: "-0.5s",
    dx: 3,
    dy: -6,
  },
  {
    id: "bolt-nut-sm-top",
    src: "/assets/tools/bolt-nut.png",
    alt: "Bolt and nut",
    size: 24,
    x: -54,
    y: -108,
    rot: 22,
    opacity: 0.78,
    dur: "8.6s",
    delay: "-2.1s",
    dx: -3,
    dy: -5,
  },
  {
    id: "hammer-lg",
    src: "/assets/tools/hammer.png",
    alt: "Hammer",
    size: 48,
    x: 96,
    y: -82,
    rot: 16,
    opacity: 0.95,
    dur: "7.8s",
    delay: "-1.4s",
    dx: -4,
    dy: -7,
  },
  {
    id: "tape-measure-sm",
    src: "/assets/tools/tape-measure.png",
    alt: "Tape measure",
    size: 28,
    x: 122,
    y: -22,
    rot: -12,
    opacity: 0.82,
    dur: "9.2s",
    delay: "-3.8s",
    dx: 3,
    dy: -5,
  },
  {
    id: "screwdriver-md",
    src: "/assets/tools/screwdriver.png",
    alt: "Screwdriver",
    size: 42,
    x: 108,
    y: 44,
    rot: 28,
    opacity: 0.9,
    dur: "8.2s",
    delay: "-0.9s",
    dx: -3,
    dy: -6,
  },
  {
    id: "bolt-nut-sm-bottom",
    src: "/assets/tools/bolt-nut.png",
    alt: "Bolt and nut",
    size: 26,
    x: 64,
    y: 102,
    rot: -32,
    opacity: 0.76,
    dur: "9.6s",
    delay: "-4.2s",
    dx: 2,
    dy: -4,
  },
  {
    id: "pliers-lg",
    src: "/assets/tools/pliers.png",
    alt: "Pliers",
    size: 46,
    x: -86,
    y: 86,
    rot: -24,
    opacity: 0.92,
    dur: "7.6s",
    delay: "-2.8s",
    dx: 4,
    dy: -6,
  },
  {
    id: "tape-measure-md",
    src: "/assets/tools/tape-measure.png",
    alt: "Tape measure",
    size: 36,
    x: -118,
    y: 12,
    rot: 14,
    opacity: 0.86,
    dur: "8.8s",
    delay: "-1.7s",
    dx: -3,
    dy: -5,
  },
  {
    id: "screwdriver-sm",
    src: "/assets/tools/screwdriver.png",
    alt: "Screwdriver",
    size: 28,
    x: -24,
    y: 108,
    rot: -40,
    opacity: 0.78,
    dur: "9.0s",
    delay: "-5.1s",
    dx: 3,
    dy: -4,
  },
  {
    id: "pliers-sm",
    src: "/assets/tools/pliers.png",
    alt: "Pliers",
    size: 26,
    x: 34,
    y: -106,
    rot: 34,
    opacity: 0.8,
    dur: "8.4s",
    delay: "-3.0s",
    dx: -2,
    dy: -5,
  },
  {
    id: "hammer-sm",
    src: "/assets/tools/hammer.png",
    alt: "Hammer",
    size: 30,
    x: 116,
    y: 88,
    rot: -15,
    opacity: 0.82,
    dur: "9.4s",
    delay: "-6.0s",
    dx: -3,
    dy: -5,
  },
];

const AMBIENT_GRADIENTS = [
  "var(--onboarding-glow-0)",
  "var(--onboarding-glow-1)",
  "var(--onboarding-glow-2)",
];

function FloatingToolsHero() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto flex h-[272px] w-[280px] items-center justify-center"
    >
      {/* 11 Scattered Organic Slow-Drifting 3D Tools */}
      <div className="pointer-events-none absolute inset-0">
        {SCATTERED_TOOLS.map((tool) => (
          <div
            key={tool.id}
            style={{
              left: "50%",
              top: "50%",
              width: tool.size,
              height: tool.size,
              opacity: tool.opacity,
              transform: `translate(-50%, -50%) translate3d(${tool.x}px, ${tool.y}px, 0)`,
            }}
            className="pointer-events-none absolute select-none"
          >
            <div
              style={
                {
                  "--rot": `${tool.rot}deg`,
                  "--dur": tool.dur,
                  "--delay": tool.delay,
                  "--dx": `${tool.dx}px`,
                  "--dy": `${tool.dy}px`,
                } as React.CSSProperties
              }
              className="tm-tool-drift h-full w-full"
            >
              <img
                src={tool.src}
                alt={tool.alt}
                width={tool.size}
                height={tool.size}
                loading="eager"
                decoding="sync"
                className="h-full w-full object-contain select-none"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Floating Handy Mascot */}
      <div className="tm-handy-float relative z-10 flex h-36 w-36 items-center justify-center">
        <HandyMascot
          pose="happy"
          size={144}
          className="h-36 w-36 drop-shadow-[0_14px_24px_rgba(48,36,33,0.16)]"
        />
      </div>
    </div>
  );
}

export function OnboardingModal() {
  const pathname = usePathname();
  const router = useRouter();
  const onboardingDone = useStorageFlag(ONBOARDING_DONE_KEY);
  const { setActiveRole, setUserLocation, consentAt, recordConsent } =
    useDemoApp();

  const [step, setStep] = useState<1 | 2>(1);
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedAreaId, setSelectedAreaId] = useState<string>("kukusan");
  const [streetAddress, setStreetAddress] = useState<string>(
    DEPOK_SERVICE_AREAS[0].address
  );
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsAreaLabel, setGpsAreaLabel] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "requesting" | "synced" | "fallback"
  >("idle");
  const [gpsNote, setGpsNote] = useState<string | null>(null);
  const [showDepokFallback, setShowDepokFallback] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pausedUntilRef = useRef<number>(0);
  const slideIdxRef = useRef<number>(0);

  const isAllowedRoute = pathname === "/" || pathname === "/home";
  const open = !onboardingDone && isAllowedRoute;

  useEffect(() => {
    slideIdxRef.current = slideIdx;
  }, [slideIdx]);

  const scrollToSlide = useCallback((idx: number) => {
    const track = trackRef.current;
    const el = slideRefs.current[idx];
    if (!track || !el) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (idx === 0) {
      track.scrollTo({
        left: 0,
        behavior: reduced ? "auto" : "smooth",
      });
    } else {
      el.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
    }
    setSlideIdx(idx);
  }, []);

  useEffect(() => {
    if (!open || step !== 1) return;
    const root = trackRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idx = Number(
              (entry.target as HTMLElement).dataset.slideIndex || "0"
            );
            setSlideIdx(idx);
          }
        }
      },
      { root, threshold: 0.6 }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [open, step]);

  // Auto-swipe carousel: 0 -> 1 -> 2 -> fast smooth loop back to 0
  useEffect(() => {
    if (!open || step !== 1) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const intervalId = window.setInterval(() => {
      if (Date.now() < pausedUntilRef.current) return;
      const nextIdx = (slideIdxRef.current + 1) % 3;
      scrollToSlide(nextIdx);
    }, 3200);

    return () => window.clearInterval(intervalId);
  }, [open, step, scrollToSlide]);

  if (!open) return null;

  const selectedPreset =
    DEPOK_SERVICE_AREAS.find((a) => a.id === selectedAreaId) ||
    DEPOK_SERVICE_AREAS[0];

  const activeCoords = gpsCoords || selectedPreset.coords;
  const activeAreaLabel = gpsAreaLabel || selectedPreset.area;
  const outsideDepok = isOutsideDepokPilotCoords(activeCoords);
  const showDepokChips = !gpsCoords || outsideDepok || showDepokFallback;
  const showDistanceMismatch = isAddressFarFromGps({
    gpsActive: Boolean(gpsCoords),
    gpsCoords,
    gpsAreaLabel,
    typedAddress: streetAddress,
  });

  function pauseAutoScroll(durationMs = 4500) {
    pausedUntilRef.current = Date.now() + durationMs;
  }

  function finishOnboarding(targetRoute?: string) {
    if (!consentAt) recordConsent();
    setActiveRole("homeowner");
    setStorageFlag(ONBOARDING_DONE_KEY, true);
    setStep(1);
    setSlideIdx(0);
    setGpsStatus("idle");
    setGpsNote(null);
    if (targetRoute && pathname !== targetRoute) {
      router.push(targetRoute);
    }
  }

  function handleSkip() {
    setStorageFlag(ONBOARDING_DONE_KEY, true);
    setStep(1);
  }

  function handleSelectArea(preset: DepokServiceAreaPreset) {
    setSelectedAreaId(preset.id);
    setStreetAddress(preset.address);
    setGpsCoords(null);
    setGpsAreaLabel(null);
    setGpsStatus("idle");
    setGpsNote(null);
  }

  function handleContinueSelectedArea() {
    setUserLocation({
      area: gpsAreaLabel || selectedPreset.area,
      address: streetAddress.trim() || selectedPreset.address,
      coords: gpsCoords || selectedPreset.coords,
    });
    finishOnboarding("/home");
  }

  function handleAllowLocation() {
    if (gpsStatus === "requesting") return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("fallback");
      setGpsNote(`GPS unavailable. Using ${selectedPreset.area}.`);
      return;
    }

    setGpsStatus("requesting");
    setGpsNote(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsCoords(coords);
        try {
          const geo = await reverseGeocodeNominatim(coords.lat, coords.lng);
          setGpsAreaLabel(geo.area);
          setStreetAddress(geo.address);
          setGpsStatus("synced");
          setGpsNote(`Live location synced: ${geo.area}`);
        } catch {
          setGpsStatus("synced");
          setGpsNote(`GPS coordinates synced near ${selectedPreset.area}.`);
        }
      },
      () => {
        setGpsStatus("fallback");
        setGpsNote(
          `Location permission skipped. Using ${selectedPreset.area}.`
        );
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 30000 }
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to ToolMate"
      className="fixed inset-y-0 left-1/2 z-[80] flex w-full max-w-[var(--tm-shell-w)] -translate-x-1/2 flex-col bg-[var(--bg-canvas)]"
    >
      {/* Ambient Tint Crossfade Layers */}
      {step === 1 &&
        AMBIENT_GRADIENTS.map((bg, idx) => (
          <div
            key={idx}
            aria-hidden="true"
            style={{
              background: bg,
              opacity: slideIdx === idx ? 1 : 0,
              transition: "opacity 450ms cubic-bezier(0.4, 0, 0.2, 1)",
            }}
            className="pointer-events-none absolute inset-0"
          />
        ))}

      {/* Clean Top Bar: Logo Left + Skip Right */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] pb-2">
        <LogoLockup variant="light" size="sm" />
        <button
          type="button"
          onClick={handleSkip}
          className="tm-tactile rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1.5 text-[12.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
        >
          Skip
        </button>
      </div>

      {step === 1 ? (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Centered Floating 3D Tools + Handy Hero */}
          <div className="flex flex-1 items-center justify-center px-4">
            <FloatingToolsHero />
          </div>

          {/* Bottom-Balanced Carousel + Pagination + CTAs */}
          <div className="flex flex-col">
            <div
              ref={trackRef}
              onPointerDown={() => pauseAutoScroll(5000)}
              onTouchStart={() => pauseAutoScroll(5000)}
              onMouseEnter={() => pauseAutoScroll(10000)}
              onMouseLeave={() => pauseAutoScroll(2500)}
              className="no-scrollbar flex w-full snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-5"
            >
              {/* Slide 1 */}
              <div
                ref={(el) => {
                  slideRefs.current[0] = el;
                }}
                data-slide-index="0"
                className="w-full shrink-0 snap-center"
              >
                <div className="flex h-[172px] flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
                  <div className="flex h-[56px] items-center justify-between gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
                        <Camera size={18} strokeWidth={1.9} />
                      </span>
                      <div>
                        <div className="text-[11px] font-bold text-[var(--accent-primary)]">
                          AI Photo Triage
                        </div>
                        <div className="text-[12.5px] font-extrabold text-[var(--text-primary)]">
                          Hazard check in seconds
                        </div>
                      </div>
                    </div>
                    <ShieldAlert
                      size={18}
                      strokeWidth={1.9}
                      className="shrink-0 text-[var(--accent-primary)]"
                    />
                  </div>
                  <div>
                    <h2 className="font-display text-[18px] font-extrabold leading-tight text-[var(--text-primary)]">
                      Snap &amp; Spot Hazards
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                      Take one photo. Handy spots electrical and water risks
                      before work starts.
                    </p>
                  </div>
                </div>
              </div>

              {/* Slide 2 */}
              <div
                ref={(el) => {
                  slideRefs.current[1] = el;
                }}
                data-slide-index="1"
                className="w-full shrink-0 snap-center"
              >
                <div className="flex h-[172px] flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
                  <div className="flex h-[56px] items-center justify-between gap-2 rounded-xl border border-[#BBF7D0] bg-[var(--success-bg)] px-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
                        <BadgeCheck size={18} strokeWidth={1.9} />
                      </span>
                      <div>
                        <div className="text-[11px] font-bold text-[var(--success-fg)]">
                          3-Tier Vetting
                        </div>
                        <div className="text-[12.5px] font-extrabold text-[var(--text-primary)]">
                          ID, tools &amp; verified track record
                        </div>
                      </div>
                    </div>
                    <Wrench
                      size={18}
                      strokeWidth={1.9}
                      className="shrink-0 text-[var(--success-fg)]"
                    />
                  </div>
                  <div>
                    <h2 className="font-display text-[18px] font-extrabold leading-tight text-[var(--text-primary)]">
                      Verified Local Pros
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                      Every technician passes ID checks, tool-kit screening, and
                      verified job reviews.
                    </p>
                  </div>
                </div>
              </div>

              {/* Slide 3 */}
              <div
                ref={(el) => {
                  slideRefs.current[2] = el;
                }}
                data-slide-index="2"
                className="w-full shrink-0 snap-center"
              >
                <div className="flex h-[172px] flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left">
                  <div className="flex h-[56px] items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5">
                    <EscrowLockBadge size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[var(--accent-primary)]">
                        Payment Protection
                      </div>
                      <div className="text-[12.5px] font-extrabold text-[var(--text-primary)]">
                        Rp 35,000 credited to repair
                      </div>
                    </div>
                  </div>
                  <div>
                    <h2 className="font-display text-[18px] font-extrabold leading-tight text-[var(--text-primary)]">
                      Protected 2-Stage Payment
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                      Pay Rp 35,000 for inspection. Approve the quote and it
                      credits toward your fix.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Pinned Pagination Dots */}
            <div
              className="mt-3 flex items-center justify-center gap-1.5"
              role="tablist"
              aria-label="Onboarding highlights"
            >
              {[0, 1, 2].map((idx) => {
                const active = slideIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => {
                      pauseAutoScroll(4500);
                      scrollToSlide(idx);
                    }}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      active ? "w-6 bg-[var(--accent-primary)]" : "w-2 bg-[#D6CFCA]"
                    }`}
                  />
                );
              })}
            </div>

            {/* Pinned Bottom CTAs close to carousel */}
            <div className="mt-3.5 space-y-2 px-5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                Start Instant Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setStorageFlag(ONBOARDING_DONE_KEY, true);
                  router.push("/");
                }}
                className="flex h-10 w-full items-center justify-center rounded-xl text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                Sign In / Register
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Step 2: Quick Area Chips -> Centered GPS -> Mini-Map -> Street Address + Mismatch Guard */
        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="space-y-3.5 text-left">
            <div>
              <h1 className="font-display text-[21px] font-extrabold leading-tight text-[var(--text-primary)]">
                Set Your Service Area
              </h1>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Choose your Depok area or turn on live GPS to match nearby pros.
              </p>
            </div>

            {/* 1. Quick Area Chips (Smart Depok Fallback) */}
            {showDepokChips ? (
              <div>
                <div className="flex flex-wrap gap-1.5">
                  {DEPOK_SERVICE_AREAS.map((preset) => {
                    const active = !gpsCoords && preset.id === selectedAreaId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectArea(preset)}
                        className={`tm-tab-morph active:scale-[0.97] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-bold ${
                          active
                            ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <MapPin size={12} strokeWidth={2} />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11.5px] text-[var(--text-secondary)]">
                  {outsideDepok
                    ? "Outside Depok? Pick a Depok pilot area for demo matching"
                    : "Quick area pick if you prefer not to share GPS"}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-[var(--text-secondary)]">
                  Matched area: <strong className="text-[var(--text-primary)]">{activeAreaLabel}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowDepokFallback(true)}
                  className="font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
                >
                  Demo outside Depok? Pick area
                </button>
              </div>
            )}

            {/* 2. Prominent Centered Primary Action: Allow Live Location (GPS) */}
            <div className="rounded-2xl border border-[#E63E32]/25 bg-[var(--bg-card)] p-3.5">
              <button
                type="button"
                disabled={gpsStatus === "requesting"}
                onClick={handleAllowLocation}
                className={`tm-tactile active:scale-[0.97] flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 font-display text-[13.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60 ${
                  gpsCoords
                    ? "border border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-fg)]"
                    : "bg-[var(--accent-tint)] text-[var(--accent-primary)] hover:bg-[#FDE2E0]"
                }`}
              >
                <LocateFixed size={16} strokeWidth={2} className="shrink-0" />
                <span>
                  {gpsStatus === "requesting"
                    ? "Detecting Live Location..."
                    : gpsCoords
                      ? "Live Location Active (Refresh GPS)"
                      : "Allow Live Location (GPS)"}
                </span>
              </button>
              {gpsNote && (
                <div
                  role="status"
                  className="mt-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--success-fg)]"
                >
                  <CheckCircle2 size={13} strokeWidth={2} className="shrink-0" />
                  <span>{gpsNote}</span>
                </div>
              )}
            </div>

            {/* 3. Live Mini-Map Preview */}
            <LocationMiniMap
              lat={activeCoords.lat}
              lng={activeCoords.lng}
              areaLabel={activeAreaLabel}
              isLiveGps={Boolean(gpsCoords)}
            />

            {/* 4. Street Address Detail + Privacy Note */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
              <label
                htmlFor="onboarding-street-address"
                className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--text-primary)]"
              >
                <MapPin
                  size={14}
                  strokeWidth={1.85}
                  className="shrink-0 text-[var(--accent-primary)]"
                />
                <span>Street Address Detail</span>
              </label>
              <input
                id="onboarding-street-address"
                type="text"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="Enter your street address, house or kos number..."
                className="mt-2 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />

              {/* 5. Distance Mismatch Warning (Non-blocking) */}
              {showDistanceMismatch && (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg-soft)] px-3 py-2 text-[12px] font-medium leading-snug text-[var(--warning-fg)]"
                >
                  <AlertTriangle
                    size={15}
                    strokeWidth={2}
                    className="mt-0.5 shrink-0"
                  />
                  <span>
                    Your typed address seems far from your GPS pin. Double-check
                    so your technician arrives at the right place.
                  </span>
                </div>
              )}

              <div className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
                <Lock
                  size={13}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-[var(--success-fg)]"
                />
                <span>
                  Your exact street stays hidden until a technician accepts.
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={handleContinueSelectedArea}
              className="tm-tactile active:scale-[0.97] flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 font-display text-[14.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              {gpsCoords ? "Continue with Live Location" : "Continue with Selected Area"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
