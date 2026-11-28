"use client";

import React from "react";
import { Building2, QrCode } from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";

export function PaymentMethodSelector() {
  const { paymentMethod, setPaymentMethod } = useDemoApp();

  const options = [
    {
      id: "qris" as const,
      title: "QRIS Instant",
      subtitle: "GoPay, OVO, Dana, ShopeePay, or m-Banking",
      icon: QrCode,
    },
    {
      id: "ewallet_va" as const,
      title: "Virtual Account",
      subtitle: "BCA, Mandiri, BNI, BRI · Protected in Escrow",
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
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPaymentMethod(opt.id)}
              className={`flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                selected
                  ? "border-[1.5px] border-[#E63E32]"
                  : "border border-[#E6E1DE] hover:bg-[#FAF8F7]"
              }`}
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
                <p className="truncate text-[11.5px] text-[#6B625E]">
                  {opt.subtitle}
                </p>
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
          );
        })}
      </div>
    </div>
  );
}
