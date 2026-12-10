"use client";

import React, { useState } from "react";

interface UserAvatarProps {
  src?: string | null;
  name: string;
  initials?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  tone?: "dark" | "accent" | "light";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-8 w-8 rounded-lg text-[11px]",
  sm: "h-9 w-9 rounded-lg text-[11.5px]",
  md: "h-11 w-11 rounded-xl text-[13.5px]",
  lg: "h-12 w-12 rounded-xl text-[15px]",
  xl: "h-14 w-14 rounded-2xl text-[17px]",
};

const TONE_CLASSES: Record<NonNullable<UserAvatarProps["tone"]>, string> = {
  dark: "bg-[var(--bg-header)] text-white",
  accent: "bg-[var(--bg-canvas)] text-[var(--accent-primary)]",
  light: "bg-[var(--bg-card)] text-[var(--accent-primary)]",
};

function deriveInitials(name: string, fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim().slice(0, 2).toUpperCase();
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({
  src,
  name,
  initials,
  size = "md",
  tone = "dark",
  className = "",
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = typeof src === "string" ? src.trim() : "";
  const showImage = Boolean(cleanSrc) && failedSrc !== cleanSrc;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-[var(--border-subtle)] font-display font-extrabold ${SIZE_CLASSES[size]} ${TONE_CLASSES[tone]} ${className}`}
    >
      {showImage ? (
        <img
          src={cleanSrc}
          alt={name}
          loading="lazy"
          onError={() => setFailedSrc(cleanSrc)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{deriveInitials(name, initials)}</span>
      )}
    </span>
  );
}
