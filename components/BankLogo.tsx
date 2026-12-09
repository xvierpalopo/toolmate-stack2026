"use client";

import React from "react";
import type { PaymentVaBank } from "@/types/database";

/**
 * Crisp inline SVG official-color wordmarks for Indonesian VA banks.
 * Rendered inside a clean white pill so official brand colors stay sharp in Light & Dark Mode.
 */
export function BankLogo({ bank }: { bank: PaymentVaBank }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-6 w-full max-w-[64px] items-center justify-center rounded-md border border-[#E6E1DE]/80 bg-white px-1.5"
    >
      {bank === "BCA" && (
        <svg viewBox="0 0 64 20" className="h-3.5 w-auto" fill="none">
          <path
            d="M4.5 14.5C7 8.5 11.2 5 15.8 5C13.2 7.8 11.4 11 10.6 14.5H4.5Z"
            fill="#0060AF"
          />
          <text
            x="17"
            y="14.5"
            fill="#0060AF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="13.5"
            fontStyle="italic"
            letterSpacing="0.2"
          >
            BCA
          </text>
        </svg>
      )}

      {bank === "MANDIRI" && (
        <svg viewBox="0 0 72 20" className="h-3.5 w-auto" fill="none">
          <path
            d="M52 4.5C58 2.8 64.5 3.6 69 6.5C64 5.5 58.2 5.6 52 7.2V4.5Z"
            fill="#FDB813"
          />
          <text
            x="4"
            y="15"
            fill="#003D79"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize="12.5"
            letterSpacing="-0.3"
          >
            mandiri
          </text>
        </svg>
      )}

      {bank === "BNI" && (
        <svg viewBox="0 0 58 20" className="h-3.5 w-auto" fill="none">
          <rect x="2" y="4" width="12" height="12" rx="2.5" fill="#F15A22" />
          <path d="M5 13V7H7.2L10.5 11V7H12V13H9.8L6.5 9V13H5Z" fill="#FFFFFF" />
          <text
            x="18"
            y="14.5"
            fill="#005E6A"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="13.5"
            letterSpacing="0.4"
          >
            BNI
          </text>
        </svg>
      )}

      {bank === "BRI" && (
        <svg viewBox="0 0 58 20" className="h-3.5 w-auto" fill="none">
          <rect x="2" y="4" width="12" height="12" rx="2.5" fill="#00529C" />
          <text
            x="5.1"
            y="13.5"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="9.5"
          >
            B
          </text>
          <text
            x="18"
            y="14.5"
            fill="#00529C"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="13.5"
            letterSpacing="0.4"
          >
            BRI
          </text>
        </svg>
      )}
    </span>
  );
}
