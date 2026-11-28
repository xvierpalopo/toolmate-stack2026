"use client";

import React from "react";
import { Laptop, Smartphone } from "lucide-react";
import { useDemoApp, type ViewMode } from "@/components/DemoAppProvider";

const OPTIONS: Array<{
  id: ViewMode;
  label: string;
  icon: typeof Laptop;
}> = [
  { id: "desktop", label: "Laptop View", icon: Laptop },
  { id: "mobile-preview", label: "Mobile View", icon: Smartphone },
];

export function DisplayModeFooterSwitcher() {
  const { viewMode, setViewMode } = useDemoApp();

  return (
    <div className="hidden md:flex w-full items-center justify-center py-3 px-4">
      <div
        role="group"
        aria-label="Display layout switcher"
        className="inline-flex items-center gap-1 rounded-xl border border-[#E6E1DE] bg-white p-1"
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = viewMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => setViewMode(opt.id)}
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] px-3 text-center text-[11.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                active
                  ? "bg-[#302421] text-white"
                  : "text-[#6B625E] hover:bg-[#FAF8F7] hover:text-[#302421]"
              }`}
            >
              <Icon size={13} strokeWidth={1.65} className="shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DisplayModeInlineToggle({
  label = "Display Layout",
  description,
  compact = false,
}: {
  label?: string;
  description?: string;
  compact?: boolean;
}) {
  const { viewMode, setViewMode } = useDemoApp();

  return (
    <div className="hidden md:block">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[12.5px] font-bold text-[#302421]">
          {label}
        </span>
        {description && (
          <span className="text-[11px] text-[#6B625E]">{description}</span>
        )}
      </div>
      <div
        role="group"
        aria-label={label}
        className={`mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-1 ${
          compact ? "h-10" : "h-11"
        }`}
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = viewMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => setViewMode(opt.id)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] text-center text-[12.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                active
                  ? "border border-[#E63E32] bg-white text-[#E63E32]"
                  : "text-[#6B625E] hover:bg-[#FAF8F7] hover:text-[#302421]"
              }`}
            >
              <Icon size={14} strokeWidth={1.65} className="shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
