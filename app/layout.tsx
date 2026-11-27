import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { DemoAppProvider } from "@/components/DemoAppProvider";
import { AppShell } from "@/components/AppShell";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ToolMate — Verified Home Repairs",
  description:
    "AI-triage & escrow-protected home repair technician marketplace for Depok & Jakarta.",
  icons: {
    icon: [{ url: "/logo/toolmate-icon.svg", type: "image/svg+xml" }],
    shortcut: "/logo/toolmate-icon.svg",
    apple: "/logo/toolmate-icon.svg",
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#302421",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <DemoAppProvider>
          <AppShell>{children}</AppShell>
        </DemoAppProvider>
      </body>
    </html>
  );
}
