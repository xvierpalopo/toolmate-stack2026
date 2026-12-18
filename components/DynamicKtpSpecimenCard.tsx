"use client";

import React, { useMemo, useState } from "react";
import { buildKtpSpecimenData } from "@/lib/ktpSpecimen";
import { useLanguage } from "@/components/LanguageProvider";

export interface DynamicKtpSpecimenCardProps {
  technicianId: string;
  fullName: string;
  area: string;
  experienceYears: string;
  tradeCategory?: string | null;
  avatarUrl?: string | null;
  variant?: "compact" | "full";
  showCaption?: boolean;
  className?: string;
}

const SIGNATURE_PATHS: readonly string[] = [
  "M6 18 C14 6, 22 22, 32 10 C38 4, 46 19, 58 12 C66 8, 76 15, 88 11",
  "M8 16 C18 4, 24 20, 36 12 C45 6, 52 18, 64 9 C72 5, 80 16, 90 12",
  "M5 17 C15 9, 26 5, 34 16 C42 22, 54 6, 66 13 C74 17, 82 9, 91 12",
  "M7 14 C16 20, 26 4, 38 14 C48 21, 58 8, 70 12 C78 15, 84 8, 92 13",
];

function deriveInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DynamicKtpSpecimenCard({
  technicianId,
  fullName,
  area,
  experienceYears,
  tradeCategory,
  avatarUrl,
  variant = "compact",
  showCaption = true,
  className = "",
}: DynamicKtpSpecimenCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const { tr } = useLanguage();

  const data = useMemo(
    () =>
      buildKtpSpecimenData({
        id: technicianId,
        fullName,
        area,
        experienceYears,
        tradeCategory,
      }),
    [technicianId, fullName, area, experienceYears, tradeCategory]
  );

  const cleanAvatar = typeof avatarUrl === "string" ? avatarUrl.trim() : "";
  const showPhoto = Boolean(cleanAvatar) && failedSrc !== cleanAvatar;
  const isFull = variant === "full";

  const rows: ReadonlyArray<readonly [string, string]> = [
    ["Nama", data.fullName],
    ["Tempat/Tgl Lahir", `${data.birthPlace}, ${data.birthDateFormatted}`],
    ["Jenis Kelamin", data.gender],
    ["Alamat", data.addressLine],
    ["Kecamatan", data.district],
    ["Pekerjaan", data.occupation],
    ["Berlaku Hingga", data.validUntil],
  ];

  return (
    <div className={`w-full text-left ${className}`}>
      <div
        data-testid={`dynamic-ktp-specimen-${variant}`}
        className="relative aspect-[1.586/1] w-full overflow-hidden rounded-xl border border-[#8CBAD4] bg-[#D9EEF9] text-[#112233] select-none dark:border-[var(--border-strong)] dark:bg-[#CFE4F1]"
      >
        {/* Subtle e-KTP guilloche background pattern */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 252"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
        >
          <path
            d="M0 44 Q100 18 200 44 T400 44"
            fill="none"
            stroke="#5D9DC0"
            strokeWidth="1"
          />
          <path
            d="M0 112 Q100 84 200 112 T400 112"
            fill="none"
            stroke="#5D9DC0"
            strokeWidth="1"
          />
          <path
            d="M0 180 Q100 152 200 180 T400 180"
            fill="none"
            stroke="#5D9DC0"
            strokeWidth="1"
          />
          <circle
            cx="200"
            cy="132"
            r="68"
            fill="none"
            stroke="#5D9DC0"
            strokeWidth="0.9"
            strokeDasharray="4 4"
          />
        </svg>

        {/* Card Content */}
        <div
          className={`relative z-10 flex h-full w-full flex-col justify-between ${
            isFull ? "p-2.5 sm:p-5" : "p-2 sm:p-2.5"
          }`}
        >
          {/* Header: Province & City/Regency */}
          <div
            className={`border-b border-[#8CBAD4] text-center font-display font-extrabold tracking-wide text-[#0E2438] ${
              isFull
                ? "pb-1 text-[9px] leading-tight sm:pb-2 sm:text-[13.5px]"
                : "pb-1 text-[8.5px] leading-tight sm:text-[10px]"
            }`}
          >
            <div className="truncate">{data.provinceHeader}</div>
            <div className="truncate">{data.cityHeader}</div>
          </div>

          {/* Body: Left Data + Right Photo & Signature */}
          <div
            className={`flex min-h-0 flex-1 items-stretch justify-between ${
              isFull ? "gap-2 pt-1.5 sm:gap-4 sm:pt-2.5" : "gap-2 pt-1"
            }`}
          >
            {/* Left Info Column */}
            <div className="flex min-w-0 flex-1 flex-col justify-between">
              {/* NIK */}
              <div
                className={`flex items-baseline gap-1.5 ${
                  isFull ? "mb-1 sm:mb-2" : "mb-0.5"
                }`}
              >
                <span
                  className={`shrink-0 font-bold text-[#1D3B56] ${
                    isFull
                      ? "text-[8px] sm:text-[11.5px]"
                      : "text-[7.5px] sm:text-[8.5px]"
                  }`}
                >
                  NIK
                </span>
                <span
                  data-testid="ktp-specimen-nik"
                  className={`truncate font-mono font-extrabold tracking-[0.06em] text-[#0B1F33] ${
                    isFull
                      ? "text-[10px] sm:text-[17px]"
                      : "text-[9.5px] sm:text-[11.5px]"
                  }`}
                >
                  : {data.nik}
                </span>
              </div>

              {/* Fields */}
              <div
                className={`grid grid-cols-[auto_auto_1fr] items-baseline gap-x-1 ${
                  isFull
                    ? "gap-y-[1px] text-[7.5px] leading-[1.22] sm:gap-y-1 sm:text-[11.5px] sm:leading-[1.28]"
                    : "gap-y-[1px] text-[7px] leading-[1.2] sm:text-[8.5px] sm:leading-[1.24]"
                }`}
              >
                {rows.map(([label, value]) => (
                  <React.Fragment key={label}>
                    <span className="whitespace-nowrap font-semibold text-[#23435E]">
                      {label}
                    </span>
                    <span className="font-semibold text-[#23435E]">:</span>
                    <span className="truncate font-bold text-[#0E2438]">
                      {value}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Right Column: Pas Foto + Issue Date + Signature */}
            <div className="flex w-[25%] shrink-0 flex-col items-center justify-between">
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[4px] border border-[#7BAEC9] bg-[#C81E1E]">
                {showPhoto ? (
                  <img
                    src={cleanAvatar}
                    alt={tr(`ID portrait for ${fullName}`, `Foto KTP ${fullName}`)}
                    onError={() => setFailedSrc(cleanAvatar)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-[14px] font-extrabold text-white sm:text-[18px]">
                    {deriveInitials(fullName)}
                  </div>
                )}
              </div>

              <div className="mt-0.5 flex w-full flex-col items-center text-center">
                <div
                  className={`w-full truncate font-bold text-[#143048] ${
                    isFull
                      ? "text-[6px] leading-tight sm:text-[9px]"
                      : "text-[5.5px] leading-tight sm:text-[6.5px]"
                  }`}
                >
                  {data.issueCity}
                </div>
                <div
                  className={`font-semibold text-[#1D3B56] ${
                    isFull
                      ? "text-[6px] leading-tight sm:text-[8.5px]"
                      : "text-[5.5px] leading-tight sm:text-[6.5px]"
                  }`}
                >
                  {data.issueDateFormatted}
                </div>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 96 24"
                  className={
                    isFull
                      ? "mt-0.5 h-3 w-full sm:h-5"
                      : "mt-0.5 h-2.5 w-full sm:h-3"
                  }
                >
                  <path
                    d={SIGNATURE_PATHS[data.signatureVariant]}
                    fill="none"
                    stroke="#112233"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Diagonal Specimen Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
        >
          <span
            className={`-rotate-12 whitespace-nowrap rounded border border-[#E63E32]/25 font-display font-extrabold tracking-[0.16em] text-[#E63E32]/22 ${
              isFull
                ? "px-3 py-1 text-[11px] sm:px-5 sm:py-1.5 sm:text-[18px]"
                : "px-2.5 py-0.5 text-[10px] sm:text-[12px]"
            }`}
          >
            {tr("SPECIMEN • DEMO ONLY", "SPESIMEN • KHUSUS DEMO")}
          </span>
        </div>
      </div>

      {showCaption && (
        <p className="mt-1.5 text-[11px] text-[var(--text-subtle)]">
          {tr(
            "Sample ID card generated for demo verification review.",
            "Contoh KTP yang dibuat untuk peninjauan verifikasi demo."
          )}
        </p>
      )}
    </div>
  );
}
