"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Calendar,
  CalendarCheck,
  Camera,
  Home,
  User,
} from "lucide-react";
import { useDemoApp } from "@/components/DemoAppProvider";

export function BottomNav() {
  const pathname = usePathname();
  const { activeRole } = useDemoApp();

  const isTechRoute = pathname === "/tech" || pathname.startsWith("/tech/");
  const showTechNav =
    isTechRoute || (activeRole === "technician" && pathname === "/profile");

  const homeownerTabs = [
    {
      label: "Home",
      href: "/home",
      icon: Home,
      active: pathname === "/home",
    },
    {
      label: "Scan",
      href: "/scan",
      icon: Camera,
      active: pathname.startsWith("/scan") || pathname.startsWith("/diagnosis"),
    },
    {
      label: "Bookings",
      href: "/bookings",
      icon: CalendarCheck,
      active:
        pathname.startsWith("/bookings") ||
        pathname.startsWith("/technicians"),
    },
    {
      label: "Profile",
      href: "/profile",
      icon: User,
      active: pathname === "/profile",
    },
  ];

  const techTabs = [
    {
      label: "Jobs",
      href: "/tech/jobs",
      icon: Briefcase,
      active:
        pathname.startsWith("/tech/jobs") ||
        pathname.startsWith("/tech/active-job") ||
        pathname.startsWith("/tech/quote") ||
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

  const tabs = showTechNav ? techTabs : homeownerTabs;

  return (
    <nav
      aria-label="Mobile navigation"
      className="pointer-events-none fixed bottom-0 left-1/2 z-30 w-full max-w-[440px] -translate-x-1/2 px-4 pb-[max(14px,env(safe-area-inset-bottom))] @3xl:hidden"
    >
      <div className="pointer-events-auto flex h-[68px] items-center justify-between gap-1.5 rounded-[34px] border border-[#EFE3DE]/70 bg-white px-2.5 shadow-nav">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] transition-colors ${
                tab.active
                  ? "bg-[#FFD5CF] text-[#E63E32]"
                  : "text-[#7A6A65] hover:bg-[#FFF8F5]"
              }`}
            >
              <Icon size={20} strokeWidth={1.75} />
              <span className="text-[11px] font-semibold leading-none">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
