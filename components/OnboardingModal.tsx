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
import { HandyOrbitHero } from "@/components/HandyOrbitHero";
import { EscrowLockBadge } from "@/components/EscrowLockBadge";
import { LogoLockup } from "@/components/LogoLockup";
import { LocationMiniMap } from "@/components/LocationMiniMap";
import {
  SERVICE_CITY_PRESETS,
  isAddressFarFromGps,
  type ServiceCityPreset,
} from "@/components/depokAreaGuard";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ONBOARDING_DONE_KEY,
  setStorageFlag,
  useStorageFlag,
} from "@/components/onboardingStorage";
import {
  isOutsideDepokPilotCoords,
  reverseGeocodeNominatim,
} from "@/lib/geo";

const AMBIENT_GRADIENTS = [
  "var(--onboarding-glow-0)",
  "var(--onboarding-glow-1)",
  "var(--onboarding-glow-2)",
];

function FloatingToolsHero() {
  return <HandyOrbitHero variant="onboarding" pose="happy" />;
}

export function OnboardingModal() {
  const pathname = usePathname();
  const router = useRouter();
  const { tr } = useLanguage();
  const onboardingDone = useStorageFlag(ONBOARDING_DONE_KEY);
  const { setActiveRole, setUserLocation, consentAt, recordConsent } =
    useDemoApp();

  const [step, setStep] = useState<1 | 2>(1);
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedAreaId, setSelectedAreaId] = useState<string>("depok-ui");
  const [streetAddress, setStreetAddress] = useState<string>(
    SERVICE_CITY_PRESETS[0].address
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
    SERVICE_CITY_PRESETS.find((a) => a.id === selectedAreaId) ||
    SERVICE_CITY_PRESETS[0];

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

  function handleSelectArea(preset: ServiceCityPreset) {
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
      setGpsNote(tr(`GPS unavailable. Using ${selectedPreset.area}.`, `GPS tidak tersedia. Memakai ${selectedPreset.area}.`));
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
          setGpsNote(tr(`Live location synced: ${geo.area}`, `Lokasi terkini tersinkron: ${geo.area}`));
        } catch {
          setGpsStatus("synced");
          setGpsNote(tr(`GPS coordinates synced near ${selectedPreset.area}.`, `Titik GPS tersinkron di sekitar ${selectedPreset.area}.`));
        }
      },
      () => {
        setGpsStatus("fallback");
        setGpsNote(
          tr(`Location permission skipped. Using ${selectedPreset.area}.`, `Izin lokasi dilewati. Memakai ${selectedPreset.area}.`)
        );
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 30000 }
    );
  }

  return (
    <div
      data-i18n-native="true"
      role="dialog"
      aria-modal="true"
      aria-label={tr("Welcome to ToolMate", "Selamat datang di ToolMate")}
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
          {tr("Skip", "Lewati")}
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
                          {tr("AI Issue Detection", "Deteksi Masalah Berbasis AI")}
                        </div>
                        <div className="text-[12.5px] font-extrabold text-[var(--text-primary)]">
                          {tr("Hazard check in seconds", "Cek bahaya dalam hitungan detik")}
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
                      {tr("Snap & Spot Hazards", "Foto & Kenali Bahaya")}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                      {tr(
                        "Take one photo. Handy spots electrical and water risks before work starts.",
                        "Cukup satu foto. Handy mengenali risiko listrik dan air sebelum pekerjaan dimulai."
                      )}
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
                          {tr("3-Tier Vetting", "Seleksi 3 Tahap")}
                        </div>
                        <div className="text-[12.5px] font-extrabold text-[var(--text-primary)]">
                          {tr("ID, tools & verified track record", "KTP, peralatan & rekam jejak terverifikasi")}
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
                      {tr("Verified Local Pros", "Teknisi Lokal Terverifikasi")}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                      {tr(
                        "Every technician passes ID checks, tool-kit screening, and verified job reviews.",
                        "Setiap teknisi lolos cek KTP, pemeriksaan peralatan, dan ulasan kerja terverifikasi."
                      )}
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
                        {tr("Payment Protection", "Perlindungan Pembayaran")}
                      </div>
                      <div className="text-[12.5px] font-extrabold text-[var(--text-primary)]">
                        {tr("Rp 35,000 credited to repair", "Rp 35.000 dipotong dari biaya perbaikan")}
                      </div>
                    </div>
                  </div>
                  <div>
                    <h2 className="font-display text-[18px] font-extrabold leading-tight text-[var(--text-primary)]">
                      {tr("Protected 2-Stage Payment", "Pembayaran 2 Tahap Terlindungi")}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                      {tr(
                        "Pay Rp 35,000 for inspection. Approve the quote and it credits toward your fix.",
                        "Bayar Rp 35.000 untuk biaya pengecekan. Setujui penawaran dan biaya itu dipotong dari tagihan perbaikan."
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Pinned Pagination Dots */}
            <div
              className="mt-3 flex items-center justify-center gap-1.5"
              role="tablist"
              aria-label={tr("Onboarding highlights", "Sorotan pengenalan")}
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
                {tr("Start Instant Demo", "Mulai Demo Instan")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStorageFlag(ONBOARDING_DONE_KEY, true);
                  router.push("/");
                }}
                className="flex h-10 w-full items-center justify-center rounded-xl text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                {tr("Sign In / Register", "Masuk / Daftar")}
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
                {tr("Set Your Service Area", "Atur Area Layanan Anda")}
              </h1>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                {tr(
                  "Choose your city area or turn on live GPS to match nearby pros.",
                  "Pilih area kota atau nyalakan GPS untuk menemukan teknisi terdekat."
                )}
              </p>
            </div>

            {/* 1. Quick City Presets */}
            {showDepokChips ? (
              <div>
                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_CITY_PRESETS.map((preset) => {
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
                    ? tr("Outside active hubs? Pick a city preset below for instant matching.", "Di luar area aktif? Pilih kota di atas agar langsung dicocokkan.")
                    : tr("Quick city pick if you prefer not to share GPS.", "Pilih kota cepat bila tidak ingin berbagi GPS.")}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-[var(--text-secondary)]">
                  {tr("Matched area:", "Area terpilih:")} <strong className="text-[var(--text-primary)]">{activeAreaLabel}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowDepokFallback(true)}
                  className="font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
                >
                  {tr("Switch city preset", "Ganti pilihan kota")}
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
                    ? tr("Detecting Live Location...", "Mendeteksi lokasi…")
                    : gpsCoords
                      ? tr("Live Location Active (Refresh GPS)", "Lokasi Aktif (Perbarui GPS)")
                      : tr("Allow Live Location (GPS)", "Izinkan Lokasi Terkini (GPS)")}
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
                <span>{tr("Street Address Detail", "Detail Alamat Jalan")}</span>
              </label>
              <input
                id="onboarding-street-address"
                type="text"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder={tr("Enter your street address, house or kos number...", "Tulis nama jalan, nomor rumah, atau nomor kos…")}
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
                    {tr(
                      "Your typed address seems far from your GPS pin. Double-check so your technician arrives at the right place.",
                      "Alamat yang Anda ketik tampak jauh dari titik GPS. Cek lagi agar teknisi datang ke tempat yang tepat."
                    )}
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
                  {tr(
                    "Your exact street stays hidden until a technician accepts.",
                    "Alamat lengkap Anda tetap tersembunyi sampai teknisi menerima pesanan."
                  )}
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
              {gpsCoords
                ? tr("Continue with Live Location", "Lanjut dengan Lokasi Terkini")
                : tr("Continue with Selected Area", "Lanjut dengan Area Terpilih")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
