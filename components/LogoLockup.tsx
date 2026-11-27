import React from "react";

export function LogoLockup({
  variant = "light",
  size = "md",
}: {
  variant?: "light" | "dark";
  size?: "sm" | "md";
}) {
  const iconSize = size === "sm" ? 32 : 40;
  const textClass =
    size === "sm" ? "text-[18px]" : "text-[22px]";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/logo/toolmate-icon.svg"
        alt="ToolMate icon"
        width={iconSize}
        height={iconSize}
        className="shrink-0 rounded-[10px]"
      />
      <span
        className={`font-display font-extrabold tracking-tight leading-none ${textClass} ${
          variant === "light" ? "text-white" : "text-[#302421]"
        }`}
      >
        ToolMate
      </span>
    </div>
  );
}
