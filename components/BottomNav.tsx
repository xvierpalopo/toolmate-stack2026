"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Calendar,
  CalendarCheck,
  Home,
  ScanLine,
  User,
  Wrench,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";

export function BottomNav() {
  const pathname = usePathname();
  const { activeRole } = useDemoApp();

  const isTechRoute = pathname === "/tech" || pathname.startsWith("/tech/");
  const showTechNav =
    isTechRoute || (activeRole === "technician" && pathname === "/profile");

  if (showTechNav) {
    const techTabs = [
      {
        label: "Jobs",
        href: "/tech/jobs",
        icon: Briefcase,
        active:
          pathname.startsWith("/tech/jobs") ||
          pathname.startsWith("/tech/active-job") ||
          pathname.startsWith("/tech/quote") ||
          pathname.startsWith("/tech/report") ||
          pathname.startsWith("/tech/inspection-report"),
      },
      {
        label: "Schedule",
        href: "/tech/schedule",
        icon: Calendar,
        active: pathname.startsWith("/tech/schedule"),
      },
      {
        label: "Profile",
        href: "/profile",
        icon: User,
        active: pathname === "/profile",
      },
    ];

    return (
      <nav
        aria-label="Mobile technician navigation"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 z-30 tm-shell-frame tm-shell-bordered border-t border-[var(--border-subtle)] bg-[var(--bg-card)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex h-[68px] items-center justify-around px-2">
          {techTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex h-full flex-1 flex-col items-center justify-center gap-1 border-0 bg-transparent ring-0 outline-none focus:outline-none focus-visible:outline-none transition-colors ${
                  tab.active
                    ? "text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <Icon size={20} strokeWidth={1.75} className="shrink-0" />
                <span className="text-center text-[11px] font-semibold leading-none">
                  {tab.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  const homeownerTabs = [
    {
      label: "Home",
      href: "/home",
      icon: Home,
      isScan: false,
      active: pathname === "/home",
    },
    {
      label: "Techs",
      href: "/technicians",
      icon: Wrench,
      isScan: false,
      active: pathname.startsWith("/technicians"),
    },
    {
      label: "Scan",
      href: "/scan",
      icon: ScanLine,
      isScan: true,
      active: pathname.startsWith("/scan") || pathname.startsWith("/diagnosis"),
    },
    {
      label: "Bookings",
      href: "/bookings",
      icon: CalendarCheck,
      isScan: false,
      active: pathname.startsWith("/bookings"),
    },
    {
      label: "Profile",
      href: "/profile",
      icon: User,
      isScan: false,
      active: pathname === "/profile",
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-30 w-full max-w-[430px] border-t border-[var(--border-subtle)] bg-[var(--bg-card)] pb-[env(safe-area-inset-bottom)] md:border-x"
    >
      <div className="flex h-[68px] items-end justify-between px-1.5 pb-2">
        {homeownerTabs.map((tab) => {
          const Icon = tab.icon;
          if (tab.isScan) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="flex flex-1 flex-col items-center justify-end gap-1 border-0 bg-transparent ring-0 outline-none focus:outline-none focus-visible:outline-none"
              >
                <span className="-mt-5 flex h-[52px] w-[52px] items-center justify-center rounded-[14px] border-[3px] border-[var(--bg-card)] bg-[var(--accent-primary)] text-white">
                  <Icon size={22} strokeWidth={1.75} className="shrink-0" />
                </span>
                <span
                  className={`text-center text-[11px] font-bold leading-none ${
                    tab.active
                      ? "text-[var(--accent-primary)]"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex h-[52px] flex-1 flex-col items-center justify-center gap-1 border-0 bg-transparent ring-0 outline-none focus:outline-none focus-visible:outline-none transition-colors ${
                tab.active
                  ? "text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Icon size={20} strokeWidth={1.75} className="shrink-0" />
              <span className="text-center text-[11px] font-semibold leading-none">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
