import React from "react";
import { ToolMateMark } from "@/components/ToolMateMark";

export function LogoLockup({
  variant = "light",
  size = "md",
}: {
  variant?: "light" | "dark" | "appIcon";
  size?: "sm" | "md";
}) {
  const markSize = size === "sm" ? 32 : 40;
  const textClass = size === "sm" ? "text-[19px]" : "text-[22px]";

  if (variant === "appIcon") {
    return (
      <ToolMateMark
        variant="appIcon"
        size={markSize}
        className="shrink-0 select-none"
      />
    );
  }

  return (
    <div className="inline-flex items-center gap-2 select-none">
      <ToolMateMark variant={variant} size={markSize} className="shrink-0" />
      <span
        className={`font-display font-extrabold tracking-[-0.02em] leading-none ${textClass}`}
      >
        {variant === "dark" ? (
          <span className="text-white">ToolMate</span>
        ) : (
          <>
            <span className="text-[var(--text-primary)]">Tool</span>
            <span className="text-[var(--accent-primary)]">Mate</span>
          </>
        )}
      </span>
    </div>
  );
}
