import React from "react";

export function LogoLockup({
  variant = "light",
  size = "md",
}: {
  variant?: "light" | "dark";
  size?: "sm" | "md";
}) {
  const iconSize = size === "sm" ? 30 : 38;
  const textClass = size === "sm" ? "text-[18px]" : "text-[22px]";

  return (
    <div className="inline-flex items-center gap-2 select-none">
      <img
        src="/logo/logo-hat-3d.png"
        alt="ToolMate 3D cap icon"
        width={iconSize}
        height={iconSize}
        className="shrink-0 object-contain"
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
