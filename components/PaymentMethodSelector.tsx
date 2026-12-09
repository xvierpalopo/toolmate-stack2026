"use client";

import React from "react";
import { Building2, QrCode } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";
import type { PaymentVaBank } from "@/types/database";

const VA_BANK_OPTIONS: { id: PaymentVaBank; label: string }[] = [
  { id: "BCA", label: "BCA" },
  { id: "MANDIRI", label: "Mandiri" },
  { id: "BNI", label: "BNI" },
  { id: "BRI", label: "BRI" },
];

export function PaymentMethodSelector() {
  const { paymentMethod, setPaymentMethod, selectedVaBank, setSelectedVaBank } =
    useDemoApp();

  const options = [
    {
      id: "qris" as const,
      title: "QRIS Instant",
      subtitle: "GoPay, OVO, Dana, or m-Banking",
      icon: QrCode,
    },
    {
      id: "ewallet_va" as const,
      title: "Virtual Account",
      subtitle: "BCA, Mandiri, BNI, or BRI",
      icon: Building2,
    },
  ];

  return (
    <div>
      <h2 className="text-left font-display text-[13.5px] font-bold text-[#302421]">
        Payment Method
      </h2>
      <div className="mt-2 space-y-2">
        {options.map((opt) => {
          const Icon = opt.icon;
          const selected = paymentMethod === opt.id;
          return (
            <div
              key={opt.id}
              className={`rounded-xl bg-white transition-colors ${
                selected
                  ? "border-[1.5px] border-[#E63E32]"
                  : "border border-[#E6E1DE]"
              }`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPaymentMethod(opt.id)}
                className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    selected
                      ? "bg-[#FEECEB] text-[#E63E32]"
                      : "bg-[#F6F6F6] text-[#302421]"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} className="shrink-0" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <div className="font-display text-[13.5px] font-bold text-[#302421]">
                    {opt.title}
                  </div>
                  <p className="text-[11.5px] text-[#6B625E]">{opt.subtitle}</p>
                </div>
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    selected ? "border-[#E63E32]" : "border-[#E6E1DE]"
                  }`}
                >
                  {selected && (
                    <span className="h-2 w-2 rounded-full bg-[#E63E32]" />
                  )}
                </span>
              </button>

              {opt.id === "ewallet_va" && selected && (
                <div className="border-t border-[#EFECE9] px-3 pt-2.5 pb-3">
                  <div className="text-[11px] font-semibold text-[#6B625E]">
                    Select Virtual Account Bank
                  </div>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {VA_BANK_OPTIONS.map((bank) => {
                      const active = selectedVaBank === bank.id;
                      return (
                        <button
                          key={bank.id}
                          type="button"
                          onClick={() => setSelectedVaBank(bank.id)}
                          className={`h-8 rounded-lg border text-center text-[11.5px] font-bold transition-all active:scale-95 ${
                            active
                              ? "border-[#E63E32] bg-[#FEECEB] text-[#E63E32]"
                              : "border-[#E6E1DE] bg-[#F6F6F6] text-[#302421] hover:bg-[#FAF8F7]"
                          }`}
                        >
                          {bank.label}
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
