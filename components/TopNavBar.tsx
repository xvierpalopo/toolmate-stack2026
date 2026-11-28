"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Briefcase,
  Calendar,
  CalendarCheck,
  Camera,
  Home,
  User,
} from "lucide-react";
import { LogoLockup } from "@/components/LogoLockup";
import { NotificationBell } from "@/components/NotificationCenter";
import { getInitials, useDemoApp } from "@/components/DemoAppProvider";

export function TopNavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeRole, setActiveRole, homeownerProfile, technicianProfile } =
    useDemoApp();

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

  function handleQuickSwitch() {
    const nextRole = activeRole === "homeowner" ? "technician" : "homeowner";
    setActiveRole(nextRole);
    router.push(nextRole === "technician" ? "/tech/jobs" : "/home");
  }

  return (
    <header className="hidden @3xl:block sticky top-0 z-40 w-full border-b border-[#EFE3DE] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl min-w-0 items-center justify-between gap-3 px-4 @5xl:gap-6 @5xl:px-6">
        <Link href={showTechNav ? "/tech/jobs" : "/home"} className="shrink-0">
          <LogoLockup variant="dark" size="sm" />
        </Link>

        <nav
          aria-label="Desktop navigation"
          className="flex min-w-0 items-center gap-1 @5xl:gap-1.5"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold transition-colors @5xl:gap-2 @5xl:px-4 ${
                  tab.active
                    ? "bg-[#FFD5CF] text-[#E63E32]"
                    : "text-[#7A6A65] hover:bg-[#FFF8F5] hover:text-[#302421]"
                }`}
              >
                <Icon size={17} strokeWidth={1.75} className="shrink-0" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <NotificationBell />
          <button
            type="button"
            onClick={handleQuickSwitch}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#EFE3DE] bg-[#FFF8F5] px-3.5 text-[12.5px] font-bold text-[#302421] transition-colors hover:border-[#E63E32] hover:bg-[#FFF1EC]"
            title="Switch active demo role"
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-[10.5px] font-extrabold ${
                activeRole === "technician"
                  ? "bg-[#302421] text-white"
                  : "bg-[#FFD5CF] text-[#E63E32]"
              }`}
            >
              {activeRole === "technician"
                ? getInitials(technicianProfile.fullName)
                : getInitials(homeownerProfile.fullName)}
            </span>
            <span>
              {activeRole === "technician"
                ? technicianProfile.fullName
                : homeownerProfile.fullName}
            </span>
            <ArrowLeftRight
              size={13}
              strokeWidth={1.65}
              className="shrink-0 text-[#E63E32]"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
