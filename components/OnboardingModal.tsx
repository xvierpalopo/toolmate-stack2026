"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  LocateFixed,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { HandyMascot } from "@/components/HandyMascot";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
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
];

const ORBIT_BOTS = [
  { angle: 0, fill: "#FEECEB", stroke: "#E63E32", blinkDur: "3.7s", blinkDelay: "0.2s", glanceDur: "5.1s", glanceDelay: "0.4s" },
  { angle: 60, fill: "#FFFFFF", stroke: "#302421", blinkDur: "4.3s", blinkDelay: "1.1s", glanceDur: "6.4s", glanceDelay: "1.5s" },
  { angle: 120, fill: "#E6E1DE", stroke: "#302421", blinkDur: "5.1s", blinkDelay: "2.0s", glanceDur: "4.3s", glanceDelay: "0.8s" },
  { angle: 180, fill: "#FEECEB", stroke: "#E63E32", blinkDur: "6.4s", blinkDelay: "0.7s", glanceDur: "3.7s", glanceDelay: "2.1s" },
  { angle: 240, fill: "#FFFFFF", stroke: "#302421", blinkDur: "3.7s", blinkDelay: "2.6s", glanceDur: "5.1s", glanceDelay: "1.2s" },
  { angle: 300, fill: "#E6E1DE", stroke: "#302421", blinkDur: "4.3s", blinkDelay: "1.8s", glanceDur: "6.4s", glanceDelay: "2.8s" },
];

const AMBIENT_GRADIENTS = [
  "radial-gradient(circle at 50% 24%, rgba(254, 236, 235, 0.92) 0%, rgba(246, 246, 246, 0) 70%)",
  "radial-gradient(circle at 50% 24%, rgba(240, 253, 244, 0.92) 0%, rgba(246, 246, 246, 0) 70%)",
  "radial-gradient(circle at 50% 24%, rgba(230, 225, 222, 0.72) 0%, rgba(246, 246, 246, 0) 70%)",
];

function GrokOrbitRing() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
    >
      <div className="tm-orbit-ring relative h-[212px] w-[212px]">
        {ORBIT_BOTS.map((bot) => {
          const rad = (bot.angle * Math.PI) / 180;
          const x = Math.round(Math.cos(rad) * 92);
          const y = Math.round(Math.sin(rad) * 92);
          return (
            <div
              key={bot.angle}
              style={{
                left: `calc(50% + ${x}px - 15px)`,
                top: `calc(50% + ${y}px - 15px)`,
              }}
              className="absolute h-[30px] w-[30px]"
            >
              <div className="tm-orbit-item h-full w-full">
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 30 30"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  style={
                    {
                      "--glance-dur": bot.glanceDur,
                      "--glance-delay": bot.glanceDelay,
                    } as React.CSSProperties
                  }
                  className="tm-bot-glance"
                >
                  <rect
                    x="3"
                    y="4"
                    width="24"
                    height="22"
                    rx="9"
                    fill={bot.fill}
                    stroke={bot.stroke}
                    strokeWidth="1.8"
                  />
                  <g
                    style={
                      {
                        "--glance-dur": bot.glanceDur,
                        "--glance-delay": bot.glanceDelay,
                      } as React.CSSProperties
                    }
                    className="tm-eye-glance"
                  >
                    <g
                      style={
                        {
                          "--blink-dur": bot.blinkDur,
                          "--blink-delay": bot.blinkDelay,
                        } as React.CSSProperties
                      }
                      className="tm-eye-blink"
                    >
                      <circle cx="11.5" cy="14.5" r="1.9" fill="#302421" />
                      <circle cx="18.5" cy="14.5" r="1.9" fill="#302421" />
                    </g>
                  </g>
                </svg>
              </div>
            </div>
          );
        })}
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
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "requesting" | "fallback"
  >("idle");
  const [gpsNote, setGpsNote] = useState<string | null>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const isAllowedRoute = pathname === "/" || pathname === "/home";
  const open = !onboardingDone && isAllowedRoute;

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

  if (!open) return null;

  const selectedPreset =
    DEPOK_PILOT_AREAS.find((a) => a.id === selectedAreaId) ||
    DEPOK_PILOT_AREAS[0];

  function scrollToSlide(idx: number) {
    const el = slideRefs.current[idx];
    if (!el) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      inline: "center",
      block: "nearest",
    });
    setSlideIdx(idx);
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

  function handleUseSelectedArea() {
    setUserLocation({
      area: selectedPreset.area,
      address: selectedPreset.address,
      coords: selectedPreset.coords,
    });
    finishOnboarding("/home");
  }

  function handleAllowLocation() {
    if (gpsStatus === "requesting") return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("fallback");
      setGpsNote(`GPS unavailable. Using ${selectedPreset.area}.`);
      setUserLocation({
        area: selectedPreset.area,
        address: selectedPreset.address,
        coords: selectedPreset.coords,
      });
      window.setTimeout(() => finishOnboarding("/home"), 600);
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
        try {
          const geo = await reverseGeocodeNominatim(coords.lat, coords.lng);
          setUserLocation({
            area: geo.area,
            address: geo.address,
            coords,
          });
        } catch {
          setUserLocation({
            area: selectedPreset.area,
            address: selectedPreset.address,
            coords,
          });
        }
        finishOnboarding("/home");
      },
      () => {
        setGpsStatus("fallback");
        setGpsNote(
          `Location permission skipped. Using ${selectedPreset.area} instead.`
        );
        setUserLocation({
          area: selectedPreset.area,
          address: selectedPreset.address,
          coords: selectedPreset.coords,
        });
        window.setTimeout(() => finishOnboarding("/home"), 700);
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
      {/* Ambient Tint Crossfade Layers (Runmo 450ms delayed opacity crossfade) */}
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

      {/* Top Bar with always-accessible Skip */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] pb-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E1DE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#302421]">
          <span className="h-2 w-2 rounded-full bg-[#E63E32]" />
          <span>ToolMate · Step {step} of 2</span>
        </span>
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
          {/* Grok Orbit Ring + Handy Mascot Hero */}
          <div className="relative mx-auto flex h-[178px] w-full items-center justify-center">
            <GrokOrbitRing />
            <div className="relative z-10 flex h-[106px] w-[106px] items-center justify-center rounded-full border border-[#E6E1DE] bg-white">
              <HandyMascot pose="happy" size={84} />
            </div>
          </div>

          {/* Runmo Scroll-Snap 3-Slide Value Carousel */}
          <div className="flex flex-col">
            <div
              ref={trackRef}
              className="no-scrollbar flex w-full snap-x snap-mandatory overflow-x-auto px-5"
            >
              {/* Slide 1 */}
              <div
                ref={(el) => {
                  slideRefs.current[0] = el;
                }}
                data-slide-index="0"
                className="w-full shrink-0 snap-center pr-1"
              >
                <div className="rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F8C9C5] bg-[#FEECEB] px-3.5 py-3">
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
                      size={20}
                      strokeWidth={1.9}
                      className="shrink-0 text-[#E63E32]"
                    />
                  </div>
                  <h2 className="mt-3.5 font-display text-[19px] font-extrabold leading-tight text-[#302421]">
                    Snap &amp; Spot Hazards
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B625E]">
                    Take a photo of the issue. Handy flags electrical and flood
                    risks before anyone touches a tool.
                  </p>
                </div>
              </div>

              {/* Slide 2 */}
              <div
                ref={(el) => {
                  slideRefs.current[1] = el;
                }}
                data-slide-index="1"
                className="w-full shrink-0 snap-center px-0.5"
              >
                <div className="rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
                        <BadgeCheck size={18} strokeWidth={1.9} />
                      </span>
                      <div>
                        <div className="text-[11px] font-bold text-[#15803D]">
                          3-Tier Vetting
                        </div>
                        <div className="text-[12.5px] font-extrabold text-[#302421]">
                          KTP, tool-kit &amp; track record
                        </div>
                      </div>
                    </div>
                    <Wrench
                      size={18}
                      strokeWidth={1.9}
                      className="shrink-0 text-[#15803D]"
                    />
                  </div>
                  <h2 className="mt-3.5 font-display text-[19px] font-extrabold leading-tight text-[#302421]">
                    3-Tier Verified Local Pros
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B625E]">
                    Every technician passes KTP ID checks, practical tool-kit
                    vetting, and verified job reviews.
                  </p>
                </div>
              </div>

              {/* Slide 3 */}
              <div
                ref={(el) => {
                  slideRefs.current[2] = el;
                }}
                data-slide-index="2"
                className="w-full shrink-0 snap-center pl-1"
              >
                <div className="rounded-2xl border border-[#E6E1DE] bg-white p-4 text-left">
                  <div className="flex items-center gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 py-2.5">
                    <EscrowLockBadge size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[#E63E32]">
                        2-Stage Escrow
                      </div>
                      <div className="text-[12.5px] font-extrabold text-[#302421]">
                        Rp 35,000 credited to repair
                      </div>
                    </div>
                  </div>
                  <h2 className="mt-3.5 font-display text-[19px] font-extrabold leading-tight text-[#302421]">
                    Protected 2-Stage Escrow
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B625E]">
                    Pay Rp 35,000 for inspection. Approve the quote and that fee
                    is credited straight to your repair.
                  </p>
                </div>
              </div>
            </div>

            {/* Pinned Pagination Dots */}
            <div
              className="mt-3.5 flex items-center justify-center gap-1.5"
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
                    onClick={() => scrollToSlide(idx)}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      active ? "w-6 bg-[#E63E32]" : "w-2 bg-[#D6CFCA]"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Pinned Bottom CTAs */}
          <div className="mt-4 space-y-2 px-5">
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
                router.push("/signup");
              }}
              className="flex h-10 w-full items-center justify-center rounded-xl text-[13px] font-bold text-[#302421] transition-colors hover:bg-[#EFECE9] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Sign In / Register
            </button>
          </div>
        </div>
      ) : (
        /* Step 2: Depok Pilot Area & Pre-Permission GPS Nudge */
        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="space-y-4 text-left">
            <div>
              <h1 className="font-display text-[21px] font-extrabold leading-tight text-[#302421]">
                Choose Your Depok Area
              </h1>
              <p className="mt-1 text-[13px] text-[#6B625E]">
                We match verified pros near your neighborhood.
              </p>
            </div>

            {/* Depok Pilot Pills + Coming Soon Badge */}
            <div>
              <div className="flex flex-wrap gap-2">
                {DEPOK_PILOT_AREAS.map((preset) => {
                  const active = preset.id === selectedAreaId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedAreaId(preset.id)}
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

            {/* Runmo 280ms Spring Nudge Pre-Permission Card */}
            <div className="rounded-2xl border border-[#E6E1DE] bg-white p-3.5">
              {/* Light Mockup Preview Frame with 280ms Spring Banner */}
              <div className="relative overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3">
                {/* Placeholder icon grid */}
                <div
                  aria-hidden="true"
                  className="grid grid-cols-4 gap-2 opacity-50"
                >
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-7 rounded-lg bg-[#E6E1DE]/70"
                    />
                  ))}
                </div>

                {/* Simulated Banner entering at 280ms with gentle spring */}
                <div className="tm-nudge-spring relative z-10 -mt-5 flex items-start gap-2.5 rounded-xl border border-[#E6E1DE] bg-white p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
                    <Lock size={15} strokeWidth={2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11.5px] font-extrabold text-[#302421]">
                        UU PDP Address Masking
                      </span>
                      <span className="text-[10px] font-bold text-[#15803D]">
                        Protected
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-[#6B625E]">
                      Your exact street stays hidden until a technician accepts
                      your booking.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-start gap-2 text-[12px] leading-snug text-[#6B625E]">
                <ShieldCheck
                  size={15}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-[#15803D]"
                />
                <span>
                  Allow GPS to sort nearby pros by real distance, or continue
                  with {selectedPreset.area}.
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
              disabled={gpsStatus === "requesting"}
              onClick={handleAllowLocation}
              className="tm-tactile flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E63E32] px-4 font-display text-[14.5px] font-bold text-white focus-visible:outline-2 focus-visible:outline-[#E63E32] disabled:opacity-60"
            >
              <LocateFixed size={16} strokeWidth={2} />
              <span>
                {gpsStatus === "requesting"
                  ? "Checking location..."
                  : "Allow Location"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleUseSelectedArea}
              className="tm-tactile flex h-11 w-full items-center justify-center rounded-xl border border-[#E6E1DE] bg-white px-4 font-display text-[13.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            >
              Use Selected Area
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
