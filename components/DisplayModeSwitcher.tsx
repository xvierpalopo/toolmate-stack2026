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
        className="inline-flex items-center gap-1 rounded-full border border-[#EFE3DE] bg-white/95 p-1 shadow-sm"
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
              className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-semibold transition-colors ${
                active
                  ? "bg-[#302421] text-white"
                  : "text-[#7A6A65] hover:bg-[#FFF8F5] hover:text-[#302421]"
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
          <span className="text-[11px] text-[#7A6A65]">{description}</span>
        )}
      </div>
      <div
        role="group"
        aria-label={label}
        className={`mt-1.5 grid grid-cols-2 gap-1 rounded-[14px] border border-[#EFE3DE] bg-[#FFF8F5] p-1 ${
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-bold transition-colors ${
                active
                  ? "border border-[#E63E32] bg-[#FFD5CF] text-[#E63E32]"
                  : "text-[#7A6A65] hover:text-[#302421]"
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
