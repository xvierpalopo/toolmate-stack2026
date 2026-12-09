import React from "react";

export function ToolMateMark({
  variant = "light",
  size = 36,
  className = "",
}: {
  variant?: "light" | "dark" | "mono" | "appIcon";
  size?: number;
  className?: string;
}) {
  if (variant === "appIcon") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="ToolMate app icon"
        className={className}
      >
        <rect x="0" y="0" width="120" height="120" rx="28" fill="#E63E32" />
        <rect x="76.72" y="23.08" width="9.88" height="19.76" rx="1.52" fill="#FFFFFF" />
        <path
          d="M 57.10 21.08 C 58.78 19.69 61.22 19.69 62.90 21.08 L 97.86 49.96 C 99.81 51.57 100.08 54.44 98.48 56.38 C 96.87 58.33 94.00 58.60 92.06 57.00 L 60.00 30.51 L 27.94 57.00 C 26.00 58.60 23.13 58.33 21.52 56.38 C 19.92 54.44 20.19 51.57 22.14 49.96 L 57.10 21.08 Z"
          fill="#FFFFFF"
          fillRule="evenodd"
        />
        <path
          d="M 60.00 27.64 L 85.84 47.40 L 85.84 93.00 C 85.84 96.04 84.32 97.56 81.28 97.56 L 38.72 97.56 C 35.68 97.56 34.16 96.04 34.16 93.00 L 34.16 48.16 L 60.00 27.64 Z"
          fill="#FFFFFF"
          fillRule="evenodd"
        />
        <rect x="54.30" y="36.76" width="5.02" height="5.02" rx="1.06" fill="#302421" />
        <rect x="60.68" y="36.76" width="5.02" height="5.02" rx="1.06" fill="#302421" />
        <rect x="54.30" y="43.14" width="5.02" height="5.02" rx="1.06" fill="#302421" />
        <rect x="60.68" y="43.14" width="5.02" height="5.02" rx="1.06" fill="#302421" />
        <path
          d="M 55.06 51.31 C 48.48 53.71 44.56 60.49 45.78 67.39 C 47.00 74.29 52.99 79.32 60.00 79.32 C 67.01 79.32 73.00 74.29 74.22 67.39 C 75.44 60.49 71.52 53.71 64.94 51.31 L 64.94 58.04 C 64.94 60.77 62.73 62.98 60.00 62.98 C 57.27 62.98 55.06 60.77 55.06 58.04 L 55.06 51.31 Z"
          fill="#302421"
          fillRule="evenodd"
        />
        <rect x="54.68" y="71.72" width="10.64" height="25.84" fill="#302421" />
      </svg>
    );
  }

  const houseColor =
    variant === "light"
      ? "var(--accent-primary)"
      : variant === "dark"
        ? "#FFFFFF"
        : "var(--text-primary)";
  const toolColor = variant === "dark" ? "#FFFFFF" : "var(--text-primary)";
  const height = Math.round((size * 112) / 120);

  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 120 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="82" y="8" width="13" height="26" rx="2" fill={houseColor} />
      <path
        d="M 56.18 5.37 C 58.40 3.54 61.60 3.54 63.82 5.37 L 109.82 43.37 C 112.38 45.48 112.74 49.27 110.63 51.82 C 108.52 54.38 104.73 54.74 102.18 52.63 L 60.00 17.78 L 17.82 52.63 C 15.27 54.74 11.48 54.38 9.37 51.82 C 7.26 49.27 7.62 45.48 10.18 43.37 L 56.18 5.37 Z"
        fill={houseColor}
        fillRule="evenodd"
      />
      <path
        d="M 20.00 40.00 C 20.00 36.69 22.69 34.00 26.00 34.00 C 29.31 34.00 32.00 36.69 32.00 40.00 L 32.00 92.00 C 32.00 93.92 32.08 94.00 34.00 94.00 L 45.00 94.00 C 48.31 94.00 51.00 96.69 51.00 100.00 C 51.00 103.31 48.31 106.00 45.00 106.00 L 34.00 106.00 C 25.35 106.00 20.00 100.65 20.00 92.00 L 20.00 40.00 Z"
        fill={houseColor}
        fillRule="evenodd"
      />
      <path
        d="M 88.00 40.00 C 88.00 36.69 90.69 34.00 94.00 34.00 C 97.31 34.00 100.00 36.69 100.00 40.00 L 100.00 92.00 C 100.00 100.65 94.65 106.00 86.00 106.00 L 75.00 106.00 C 71.69 106.00 69.00 103.31 69.00 100.00 C 69.00 96.69 71.69 94.00 75.00 94.00 L 86.00 94.00 C 87.92 94.00 88.00 93.92 88.00 92.00 L 88.00 40.00 Z"
        fill={houseColor}
        fillRule="evenodd"
      />
      <rect x="52.5" y="26" width="6.6" height="6.6" rx="1.4" fill={toolColor} />
      <rect x="60.9" y="26" width="6.6" height="6.6" rx="1.4" fill={toolColor} />
      <rect x="52.5" y="34.4" width="6.6" height="6.6" rx="1.4" fill={toolColor} />
      <rect x="60.9" y="34.4" width="6.6" height="6.6" rx="1.4" fill={toolColor} />
      <path
        d="M 53.50 45.15 C 44.84 48.30 39.69 57.22 41.29 66.30 C 42.89 75.38 50.78 82.00 60.00 82.00 C 69.22 82.00 77.11 75.38 78.71 66.30 C 80.31 57.22 75.16 48.30 66.50 45.15 L 66.50 54.00 C 66.50 57.59 63.59 60.50 60.00 60.50 C 56.41 60.50 53.50 57.59 53.50 54.00 L 53.50 45.15 Z"
        fill={toolColor}
        fillRule="evenodd"
      />
      <rect x="53" y="72" width="14" height="34" rx="4" fill={toolColor} />
    </svg>
  );
}
