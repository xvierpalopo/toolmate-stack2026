"use client";

import React from "react";
import type { PaymentVaBank } from "@/types/database";

const BANK_LOGO_ASSETS: Record<
  PaymentVaBank,
  { src: string; alt: string }
> = {
  BCA: { src: "/assets/banks/bca.svg", alt: "BCA" },
  MANDIRI: { src: "/assets/banks/mandiri.svg", alt: "Bank Mandiri" },
  BNI: { src: "/assets/banks/bni.svg", alt: "BNI" },
  BRI: { src: "/assets/banks/bri.svg", alt: "BRI" },
};

/**
 * Official local vector logos for Indonesian VA banks.
 * Rendered inside a crisp white pill badge so brand marks stay legible in Light & Dark Mode.
 */
export function BankLogo({ bank }: { bank: PaymentVaBank }) {
  const asset = BANK_LOGO_ASSETS[bank];
  return (
    <span className="inline-flex h-7 w-full max-w-[68px] items-center justify-center rounded-md border border-[var(--border-subtle)] bg-white px-1.5">
      <img
        src={asset.src}
        alt={asset.alt}
        className="h-auto max-h-[16px] w-auto max-w-[54px] object-contain"
      />
    </span>
  );
}
