"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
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
import { useDemoApp } from "@/components/DemoAppProvider";
import {
  ONBOARDING_DONE_KEY,
  setStorageFlag,
  useStorageFlag,
} from "@/components/onboardingStorage";
import { reverseGeocodeNominatim } from "@/lib/geo";

interface DepokPilotPreset {
  id: string;
  label: string;
  area: string;
  address: string;
  coords: { lat: number; lng: number };
}

const DEPOK_PILOT_AREAS: DepokPilotPreset[] = [
  {
    id: "kukusan",
    label: "Kukusan",
    area: "Kukusan, Depok",
    address: "Jl. Kukusan Raya No. 18, Beji, Depok",
    coords: { lat: -6.3645, lng: 106.824 },
  },
  {
    id: "margonda",
    label: "Margonda",
    area: "Margonda Raya, Depok",
    address: "Jl. Margonda Raya No. 214, Kemiri Muka, Depok",
    coords: { lat: -6.3698, lng: 106.8336 },
  },
  {
    id: "beji",
    label: "Beji",
    area: "Beji, Depok",
    address: "Jl. Nusantara Raya No. 42, Beji, Depok",
    coords: { lat: -6.3742, lng: 106.8145 },
  },
  {
    id: "pondok-cina",
    label: "Pondok Cina",
    area: "Pondok Cina, Depok",
    address: "Jl. Pondok Cina No. 9, Beji, Depok",
    coords: { lat: -6.3728, lng: 106.8322 },
  },
  {
    id: "ui-campus",
    label: "UI Campus Area",
    area: "UI Campus Area, Depok",
    address: "Jl. Prof. DR. Miriam Budiardjo, Kukusan, Depok",
    coords: { lat: -6.3627, lng: 106.8272 },
  },
];

interface FloatingToolSpec {
  id: string;
  src: string;
  alt: string;
  size: number;
  left: string;
  top: string;
  tilt: string;
  popDelay: string;
  floatDur: string;
  floatDelay: string;
  floatY: string;
  floatRot: string;
}

const FLOATING_TOOLS: FloatingToolSpec[] = [
  {
    id: "pipe-wrench",
    src: "/assets/tools/pipe-wrench.png",
    alt: "Pipe wrench",
    size: 56,
    left: "8%",
    top: "14%",
    tilt: "-18deg",
    popDelay: "60ms",
    floatDur: "4.4s",
    floatDelay: "0.1s",
    floatY: "-7px",
    floatRot: "5deg",
  },
  {
    id: "hammer",
    src: "/assets/tools/hammer.png",
    alt: "Hammer",
    size: 54,
    left: "76%",
    top: "12%",
    tilt: "16deg",
    popDelay: "130ms",
    floatDur: "4.9s",
    floatDelay: "0.4s",
    floatY: "-6px",
    floatRot: "-5deg",
  },
  {
    id: "screwdriver",
    src: "/assets/tools/screwdriver.png",
    alt: "Screwdriver",
    size: 46,
    left: "4%",
    top: "58%",
    tilt: "-12deg",
    popDelay: "200ms",
    floatDur: "3.9s",
    floatDelay: "0.7s",
    floatY: "-5px",
    floatRot: "4deg",
  },
  {
    id: "pliers",
    src: "/assets/tools/pliers.png",
    alt: "Pliers",
    size: 46,
    left: "79%",
    top: "56%",
    tilt: "20deg",
    popDelay: "260ms",
    floatDur: "4.2s",
    floatDelay: "0.2s",
    floatY: "-6px",
    floatRot: "-4deg",
  },
  {
    id: "tape-measure",
    src: "/assets/tools/tape-measure.png",
    alt: "Tape measure",
    size: 40,
    left: "22%",
    top: "78%",
    tilt: "-16deg",
    popDelay: "320ms",
    floatDur: "5.2s",
    floatDelay: "0.9s",
    floatY: "-5px",
    floatRot: "6deg",
  },
  {
    id: "bolt-nut",
    src: "/assets/tools/bolt-nut.png",
    alt: "Bolt and nut",
    size: 38,
    left: "65%",
    top: "78%",
    tilt: "12deg",
    popDelay: "380ms",
    floatDur: "3.7s",
    floatDelay: "0.5s",
    floatY: "-5px",
    floatRot: "-6deg",
  },
];

const AMBIENT_GRADIENTS = [
  "radial-gradient(circle at 50% 24%, rgba(254, 236, 235, 0.92) 0%, rgba(246, 246, 246, 0) 70%)",
  "radial-gradient(circle at 50% 24%, rgba(240, 253, 244, 0.92) 0%, rgba(246, 246, 246, 0) 70%)",
  "radial-gradient(circle at 50% 24%, rgba(230, 225, 222, 0.72) 0%, rgba(246, 246, 246, 0) 70%)",
];

function FloatingToolsHero() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto flex h-[228px] w-full max-w-[360px] items-center justify-center"
    >
      {FLOATING_TOOLS.map((tool) => (
        <div
          key={tool.id}
          style={
            {
              left: tool.left,
              top: tool.top,
              width: tool.size,
              height: tool.size,
              "--tilt": tool.tilt,
              "--pop-delay": tool.popDelay,
            } as React.CSSProperties
          }
          className="tm-tool-pop pointer-events-none absolute select-none"
        >
          <img
            src={tool.src}
            alt={tool.alt}
            width={tool.size}
            height={tool.size}
            style={
              {
                "--tilt": tool.tilt,
                "--float-dur": tool.floatDur,
                "--float-delay": tool.floatDelay,
                "--float-y": tool.floatY,
                "--float-rot": tool.floatRot,
              } as React.CSSProperties
            }
            className="tm-tool-float h-full w-full object-contain"
          />
        </div>
      ))}

      <div className="tm-handy-float relative z-10 flex h-[116px] w-[116px] items-center justify-center rounded-full border border-[#E6E1DE] bg-white">
        <HandyMascot pose="happy" size={92} />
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
    DEPOK_PILOT_AREAS[0].address
  );
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsAreaLabel, setGpsAreaLabel] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "requesting" | "synced" | "fallback"
  >("idle");
  const [gpsNote, setGpsNote] = useState<string | null>(null);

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
    DEPOK_PILOT_AREAS.find((a) => a.id === selectedAreaId) ||
    DEPOK_PILOT_AREAS[0];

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

  function handleSelectArea(preset: DepokPilotPreset) {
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
      className="fixed inset-y-0 left-1/2 z-[80] flex w-full max-w-[430px] -translate-x-1/2 flex-col bg-[#F6F6F6]"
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
          className="tm-tactile rounded-xl border border-[#E6E1DE] bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7] hover:text-[#302421] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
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
                <div className="flex h-[172px] flex-col justify-between rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
                  <div className="flex h-[56px] items-center justify-between gap-2 rounded-xl border border-[#F8C9C5] bg-[#FEECEB] px-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E63E32] text-white">
                        <Camera size={18} strokeWidth={1.9} />
                      </span>
                      <div>
                        <div className="text-[11px] font-bold text-[#E63E32]">
                          AI Photo Triage
                        </div>
                        <div className="text-[12.5px] font-extrabold text-[#302421]">
                          Hazard check in seconds
                        </div>
                      </div>
                    </div>
                    <ShieldAlert
                      size={18}
                      strokeWidth={1.9}
                      className="shrink-0 text-[#E63E32]"
                    />
                  </div>
                  <div>
                    <h2 className="font-display text-[18px] font-extrabold leading-tight text-[#302421]">
                      Snap &amp; Spot Hazards
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[#6B625E]">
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
                <div className="flex h-[172px] flex-col justify-between rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
                  <div className="flex h-[56px] items-center justify-between gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
                        <BadgeCheck size={18} strokeWidth={1.9} />
                      </span>
                      <div>
                        <div className="text-[11px] font-bold text-[#15803D]">
                          3-Tier Vetting
                        </div>
                        <div className="text-[12.5px] font-extrabold text-[#302421]">
                          ID, tools &amp; verified track record
                        </div>
                      </div>
                    </div>
                    <Wrench
                      size={18}
                      strokeWidth={1.9}
                      className="shrink-0 text-[#15803D]"
                    />
                  </div>
                  <div>
                    <h2 className="font-display text-[18px] font-extrabold leading-tight text-[#302421]">
                      Verified Local Pros
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[#6B625E]">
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
                <div className="flex h-[172px] flex-col justify-between rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
                  <div className="flex h-[56px] items-center gap-2.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5">
                    <EscrowLockBadge size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[#E63E32]">
                        Payment Protection
                      </div>
                      <div className="text-[12.5px] font-extrabold text-[#302421]">
                        Rp 35,000 credited to repair
                      </div>
                    </div>
                  </div>
                  <div>
                    <h2 className="font-display text-[18px] font-extrabold leading-tight text-[#302421]">
                      Protected 2-Stage Payment
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[#6B625E]">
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
                      active ? "w-6 bg-[#E63E32]" : "w-2 bg-[#D6CFCA]"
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
                className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 font-display text-[14.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                Start Instant Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setStorageFlag(ONBOARDING_DONE_KEY, true);
                  router.push("/");
                }}
                className="flex h-10 w-full items-center justify-center rounded-xl text-[13px] font-bold text-[#302421] transition-colors hover:bg-[#EFECE9] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                Sign In / Register
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Step 2: Depok Pilot Area + Street Address Detail + Integrated GPS */
        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="space-y-4 text-left">
            <div>
              <h1 className="font-display text-[21px] font-extrabold leading-tight text-[#302421]">
                Set Your Service Area
              </h1>
              <p className="mt-1 text-[13px] text-[#6B625E]">
                Choose your Depok pilot area or use live GPS to match nearby
                pros.
              </p>
            </div>

            {/* Depok Pilot Area Pills */}
            <div>
              <div className="flex flex-wrap gap-2">
                {DEPOK_PILOT_AREAS.map((preset) => {
                  const active = !gpsAreaLabel && preset.id === selectedAreaId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectArea(preset)}
                      className={`tm-tactile inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[12.5px] font-bold transition-colors ${
                        active
                          ? "border-[#E63E32] bg-[#FEECEB] text-[#E63E32]"
                          : "border-[#E6E1DE] bg-white text-[#302421] hover:bg-[#FAF8F7]"
                      }`}
                    >
                      <MapPin size={13} strokeWidth={2} />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5">
                <span className="inline-flex items-center rounded-lg border border-[#E6E1DE] bg-[#EFECE9] px-2.5 py-1 text-[11px] font-semibold text-[#6B625E]">
                  Greater Jabodetabek · Coming Soon
                </span>
              </div>
            </div>

            {/* Street Address Detail + Contextual Privacy Note */}
            <div className="rounded-2xl border border-[#E6E1DE] bg-white p-4">
              <label
                htmlFor="onboarding-street-address"
                className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#302421]"
              >
                <MapPin
                  size={14}
                  strokeWidth={1.85}
                  className="shrink-0 text-[#E63E32]"
                />
                <span>Street Address Detail</span>
              </label>
              <input
                id="onboarding-street-address"
                type="text"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="Enter your street address, house or kos number..."
                className="mt-2 h-11 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[13px] text-[#302421] placeholder:text-[#9C928E] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
              <div className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-snug text-[#6B625E]">
                <Lock
                  size={13}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-[#15803D]"
                />
                <span>
                  Your exact street stays hidden until a technician accepts.
                </span>
              </div>
            </div>

            {gpsNote && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-[#15803D] bg-[#F0FDF4] px-3 py-2 text-[12px] font-semibold text-[#15803D]"
              >
                <CheckCircle2 size={14} strokeWidth={2} className="shrink-0" />
                <span>{gpsNote}</span>
              </div>
            )}
          </div>

          <div className="mt-5 space-y-2">
            <button
              type="button"
              onClick={handleContinueSelectedArea}
              className="tm-tactile flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] px-4 font-display text-[14.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Continue with Selected Area
            </button>
            <button
              type="button"
              disabled={gpsStatus === "requesting"}
              onClick={handleAllowLocation}
              className="tm-tactile flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E6E1DE] bg-white px-4 font-display text-[13.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              <LocateFixed
                size={15}
                strokeWidth={2}
                className="shrink-0 text-[#E63E32]"
              />
              <span>
                {gpsStatus === "requesting"
                  ? "Detecting Live Location..."
                  : "Allow Live Location (GPS)"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
