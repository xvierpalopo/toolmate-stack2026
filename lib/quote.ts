import { INSPECTION_FEE_IDR } from "@/lib/supabase";

export type QuoteSection = "parts" | "labor";

export interface QuoteItemDraft {
  label: string;
  amount: number | string;
  section: unknown;
}

export interface ValidatedQuoteItem {
  label: string;
  amount: number;
  section: QuoteSection;
}

export interface QuoteTotals {
  totalQuote: number;
  inspectionCredit: number;
  remainingAmount: number;
}

export function isValidQuoteSection(value: unknown): value is QuoteSection {
  return value === "parts" || value === "labor";
}

export function validateQuoteItemInput(
  input: QuoteItemDraft
): { ok: true; item: ValidatedQuoteItem } | { ok: false; error: string } {
  const label = typeof input.label === "string" ? input.label.trim() : "";
  if (!label) {
    return { ok: false, error: "Enter a part or labor description." };
  }

  const numeric =
    typeof input.amount === "number"
      ? input.amount
      : Number(String(input.amount).replace(/\D/g, ""));

  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { ok: false, error: "Enter a positive amount in Rupiah." };
  }

  if (!isValidQuoteSection(input.section)) {
    return { ok: false, error: "Choose Parts or Labor." };
  }

  return {
    ok: true,
    item: {
      label,
      amount: Math.round(numeric),
      section: input.section,
    },
  };
}

export function calculateQuoteTotals(
  items: readonly { amount: number }[],
  inspectionCredit = INSPECTION_FEE_IDR
): QuoteTotals {
  const totalQuote = items.reduce(
    (sum, item) =>
      sum + (Number.isFinite(item.amount) && item.amount > 0 ? Math.round(item.amount) : 0),
    0
  );
  const safeCredit = Math.max(0, Math.round(inspectionCredit));
  return {
    totalQuote,
    inspectionCredit: safeCredit,
    remainingAmount: Math.max(0, totalQuote - safeCredit),
  };
}
