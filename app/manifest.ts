import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ToolMate — Verified Home Repairs",
    short_name: "ToolMate",
    description:
      "Safety-first home repairs with photo triage, multi-tier verified pros, and two-stage payment protection.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F6F6F6",
    theme_color: "#302421",
    icons: [
      {
        src: "/logo/toolmate-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
