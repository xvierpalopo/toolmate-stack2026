"use client";

import React from "react";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";

export function LightSwitchToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = theme === "light";

  return (
    <section
      aria-label="Appearance theme"
      className={`flex flex-col items-center py-4 text-center ${className}`}
    >
      <p className="font-display text-[15px] font-bold text-[var(--text-primary)]">
        {t("theme.question")}
      </p>
      <p className="mt-1 text-[12.5px] font-normal text-[var(--text-secondary)]">
        {t("theme.subtitle")}
      </p>

      {/* Ultra-Clean GoPay-Style Matte Wall Switch */}
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label={
          isLight
            ? "Light mode active. Flip switch down for dark mode"
            : "Dark mode active. Flip switch up for light mode"
        }
        data-testid="light-switch-toggle"
        data-state={isLight ? "on" : "off"}
        onClick={toggleTheme}
        className="tm-mcb-housing mt-4 flex cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--text-primary)]"
      >
        <span
          aria-hidden="true"
          className="tm-mcb-track relative block h-[72px] w-[52px] overflow-hidden rounded-[15px]"
        >
          <span
            data-testid="mcb-lever"
            data-state={isLight ? "on" : "off"}
            className="tm-mcb-lever absolute top-1/2 left-1/2 block h-[36px] w-[44px] rounded-[11px]"
          />
        </span>
      </button>
    </section>
  );
}
