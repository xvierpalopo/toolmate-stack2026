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
  Wrench,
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
      icon: Camera,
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

  const techTabs = [
    {
      label: "Jobs",
      href: "/tech/jobs",
      icon: Briefcase,
      isScan: false,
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
      isScan: false,
      active: pathname.startsWith("/tech/schedule"),
    },
    {
      label: "Profile",
      href: "/profile",
      icon: User,
      isScan: false,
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
    <header className="hidden md:block sticky top-0 z-40 w-full border-b border-[#E6E1DE] bg-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-16 max-w-6xl min-w-0 items-center justify-between gap-3 px-4 lg:gap-6 lg:px-6">
        <Link
          href={showTechNav ? "/tech/jobs" : "/home"}
          className="shrink-0 rounded-[10px] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
        >
          <LogoLockup variant="dark" size="sm" />
        </Link>

        <nav
          aria-label="Desktop navigation"
          className="flex min-w-0 items-center gap-1 lg:gap-1.5"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            if (tab.isScan) {
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className="mx-1 inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#E63E32] px-4 text-center text-[13px] font-bold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E63E32]"
                >
                  <Icon size={16} strokeWidth={1.75} className="shrink-0" />
                  <span>{tab.label}</span>
                </Link>
              );
            }

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] lg:px-3.5 ${
                  tab.active
                    ? "bg-[#FAF8F7] text-[#E63E32]"
                    : "text-[#6B625E] hover:bg-[#FAF8F7] hover:text-[#302421]"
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
            className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[12.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
            title="Switch active demo role"
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-md text-center text-[10.5px] font-extrabold ${
                activeRole === "technician"
                  ? "bg-[#302421] text-white"
                  : "bg-[#FEECEB] text-[#E63E32]"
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
