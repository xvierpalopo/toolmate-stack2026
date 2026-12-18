"use client";

import React from "react";
import { Building2, Lock, QrCode } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { BankLogo } from "@/components/BankLogo";
import type { PaymentVaBank } from "@/types/database";

const VA_BANK_OPTIONS: { id: PaymentVaBank; label: string }[] = [
  { id: "BCA", label: "BCA" },
  { id: "MANDIRI", label: "Mandiri" },
  { id: "BNI", label: "BNI" },
  { id: "BRI", label: "BRI" },
];

export function PaymentMethodSelector({
  locked = false,
  onCancelActiveInvoice,
}: {
  locked?: boolean;
  onCancelActiveInvoice?: () => void;
}) {
  const { tr } = useLanguage();
  const { paymentMethod, setPaymentMethod, selectedVaBank, setSelectedVaBank } =
    useDemoApp();

  const options = [
    {
      id: "qris" as const,
      title: tr("QRIS Instant", "QRIS Instan"),
      subtitle: tr("GoPay, OVO, Dana, or m-Banking", "GoPay, OVO, Dana, atau m-Banking"),
      icon: QrCode,
    },
    {
      id: "ewallet_va" as const,
      title: "Virtual Account",
      subtitle: tr("BCA, Mandiri, BNI, or BRI", "BCA, Mandiri, BNI, atau BRI"),
      icon: Building2,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-left font-display text-[13.5px] font-bold text-[var(--text-primary)]">
          {tr("Payment Method", "Metode Pembayaran")}
        </h2>
        {locked && (
          <div className="flex items-center gap-1.5">
            <span
              data-testid="payment-method-locked-badge"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--text-secondary)]"
            >
              <Lock size={10} strokeWidth={2} />
              <span>{tr("Locked for active invoice", "Terkunci untuk tagihan aktif")}</span>
            </span>
            {onCancelActiveInvoice && (
              <button
                type="button"
                onClick={onCancelActiveInvoice}
                className="text-[11px] font-bold text-[var(--accent-primary)] underline-offset-2 hover:underline"
              >
                {tr("Switch", "Ganti")}
              </button>
            )}
          </div>
        )}
      </div>
      <div className={`mt-2 space-y-2 ${locked ? "opacity-75" : ""}`}>
        {options.map((opt) => {
          const Icon = opt.icon;
          const selected = paymentMethod === opt.id;
          return (
            <div
              key={opt.id}
              className={`rounded-xl bg-[var(--bg-card)] transition-colors ${
                selected
                  ? "border-[1.5px] border-[var(--accent-primary)]"
                  : "border border-[var(--border-subtle)]"
              }`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={locked}
                onClick={() => {
                  if (!locked) setPaymentMethod(opt.id);
                }}
                className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    selected
                      ? "bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <div className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                    {opt.title}
                  </div>
                  <p className="text-[11.5px] text-[var(--text-secondary)]">
                    {opt.subtitle}
                  </p>
                </div>
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    selected
                      ? "border-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)]"
                  }`}
                >
                  {selected && (
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
                  )}
                </span>
              </button>

              {opt.id === "ewallet_va" && selected && (
                <div className="border-t border-[var(--border-divider)] px-3 pt-2.5 pb-3">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {tr("Select Virtual Account Bank", "Pilih Bank Virtual Account")}
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {VA_BANK_OPTIONS.map((bank) => {
                      const active = selectedVaBank === bank.id;
                      return (
                        <button
                          key={bank.id}
                          type="button"
                          disabled={locked}
                          onClick={() => {
                            if (!locked) setSelectedVaBank(bank.id);
                          }}
                          className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center text-[11px] font-bold transition-all active:scale-95 disabled:cursor-not-allowed ${
                            active
                              ? "border-[var(--accent-primary)] bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <BankLogo bank={bank.id} />
                          <span>{bank.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
