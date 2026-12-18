"use client";

import React, { useMemo } from "react";
import { Award } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { localizeCertification } from "@/lib/demoLocalization";

export interface DynamicCertSpecimenCardProps {
  technicianId: string;
  fullName: string;
  certificationLabel: string;
  tradeCategory?: string | null;
  variant?: "compact" | "full";
  className?: string;
}

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function resolveSchemeTitle(tradeCategory?: string | null): string {
  const t = (tradeCategory || "").toLowerCase();
  if (t === "ac") return "Teknisi Perawatan & Perbaikan AC Split (Level II)";
  if (t === "plumbing") return "Pelaksana Lapangan Pekerjaan Plambing";
  if (t === "electrical") return "Teknisi Instalasi Pemanfaatan Tenaga Listrik";
  return "Teknisi Perbaikan Rumah Tangga";
}

export function DynamicCertSpecimenCard({
  technicianId,
  fullName,
  certificationLabel,
  tradeCategory,
  variant = "compact",
  className = "",
}: DynamicCertSpecimenCardProps) {
  const certMeta = useMemo(() => {
    const hash = hashSeed(`${technicianId}|${fullName}|cert`);
    const regNo = `NO. REG. TM-${2023 + (hash % 3)}-${String(10000 + (hash % 89999))}`;
    const validYear = 2027 + (hash % 2);
    return {
      regNo,
      validUntil: `12-08-${validYear}`,
      scheme: resolveSchemeTitle(tradeCategory),
    };
  }, [technicianId, fullName, tradeCategory]);

  const isFull = variant === "full";
  const { tr, locale } = useLanguage();

  return (
    <div className={`w-full text-left ${className}`}>
      <div
        data-testid={`dynamic-cert-specimen-${variant}`}
        className="relative aspect-[1.42/1] w-full overflow-hidden rounded-xl border-2 border-[#B89758] bg-[#FDF9EF] text-[#241B16] select-none dark:border-[#9E7F45] dark:bg-[#F5EEDC]"
      >
        {/* Decorative inner frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1.5 rounded-lg border border-[#D4B97E]/70"
        />

        <div
          className={`relative z-10 flex h-full w-full flex-col justify-between ${
            isFull ? "p-5 sm:p-7" : "p-3"
          }`}
        >
          {/* Top header */}
          <div className="flex items-start justify-between gap-2 border-b border-[#D9C495] pb-1.5">
            <div className="min-w-0">
              <div
                className={`font-display font-extrabold tracking-wider text-[#7A5922] uppercase ${
                  isFull ? "text-[10px] sm:text-[12px]" : "text-[8px]"
                }`}
              >
                BADAN NASIONAL SERTIFIKASI PROFESI
              </div>
              <div
                className={`font-display font-extrabold text-[#241B16] ${
                  isFull ? "text-[14px] sm:text-[18px]" : "text-[10.5px]"
                }`}
              >
                SERTIFIKAT KOMPETENSI
              </div>
            </div>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#B89758] bg-[#F3E5C0] text-[#8A6522]">
              <Award size={isFull ? 16 : 13} strokeWidth={2} />
            </span>
          </div>

          {/* Center recipient */}
          <div className="my-auto py-1 text-center">
            <div
              className={`font-mono font-bold text-[#6B5430] ${
                isFull ? "text-[10px] sm:text-[11.5px]" : "text-[7.5px]"
              }`}
            >
              {certMeta.regNo}
            </div>
            <div
              className={`mt-0.5 truncate font-display font-extrabold text-[#1E1410] uppercase ${
                isFull ? "text-[15px] sm:text-[20px]" : "text-[11px]"
              }`}
            >
              {fullName}
            </div>
            <div
              className={`mt-0.5 line-clamp-2 font-semibold text-[#4D3B22] ${
                isFull ? "text-[11px] sm:text-[13px]" : "text-[8px]"
              }`}
            >
              {certMeta.scheme}
            </div>
          </div>

          {/* Footer */}
          <div
            className={`flex items-center justify-between border-t border-[#D9C495] pt-1.5 font-semibold text-[#5C4727] ${
              isFull ? "text-[10px] sm:text-[11.5px]" : "text-[7.5px]"
            }`}
          >
            <span className="truncate">
              {localizeCertification(locale, certificationLabel)}
            </span>
            <span className="shrink-0">
              {tr("Valid:", "Berlaku:")} {certMeta.validUntil}
            </span>
          </div>
        </div>

        {/* Diagonal Specimen Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
        >
          <span
            className={`-rotate-12 whitespace-nowrap rounded border border-[#E63E32]/25 font-display font-extrabold tracking-[0.16em] text-[#E63E32]/25 ${
              isFull
                ? "px-4 py-1.5 text-[13px] sm:text-[18px]"
                : "px-2.5 py-0.5 text-[9.5px]"
            }`}
          >
            {tr("SPECIMEN • DEMO ONLY", "SPESIMEN • KHUSUS DEMO")}
          </span>
        </div>
      </div>
    </div>
  );
}
