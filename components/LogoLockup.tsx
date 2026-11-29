import React from "react";

export function LogoLockup({
  variant = "light",
  size = "md",
}: {
  variant?: "light" | "dark";
  size?: "sm" | "md";
}) {
  const boxClass = size === "sm" ? "h-9 w-9 rounded-xl" : "h-10 w-10 rounded-xl";
  const imgSize = size === "sm" ? 24 : 28;
  const imgClass = size === "sm" ? "h-6 w-6 object-contain" : "h-7 w-7 object-contain";
  const textClass = size === "sm" ? "text-[18px]" : "text-[22px]";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`flex shrink-0 items-center justify-center border border-[#E6E1DE] bg-white ${boxClass}`}
      >
        <img
          src="/logo/logo-hat-3d.png"
          alt="ToolMate 3D cap icon"
          width={imgSize}
          height={imgSize}
          className={imgClass}
        />
      </span>
      <span
        className={`font-display font-extrabold tracking-tight leading-none ${textClass} ${
          variant === "dark" ? "text-white" : "text-[#302421]"
        }`}
      >
        ToolMate
      </span>
    </div>
  );
}
