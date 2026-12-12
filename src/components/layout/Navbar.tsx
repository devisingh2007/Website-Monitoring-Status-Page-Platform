"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu } from "lucide-react";
import type { UserRole } from "@/models/User";

interface NavbarProps {
  onMenuClick: () => void;
  panelRole: UserRole;
  greetingSlot: React.ReactNode;
  userMenuSlot: React.ReactNode;
}

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/analytics": "Analytics Overview",
  "/analytics/uptime": "Uptime Reports",
  "/analytics/response-time": "Response Time Analytics",
  "/analytics/availability": "Availability History",
  "/projects": "Projects",
  "/monitors": "Monitors",
  "/incidents": "Incidents",
  "/incidents/new": "Create Incident",
  "/history": "Check History",
  "/profile": "Account & Security",
  "/settings": "Settings",
  "/admin": "Admin Overview",
  "/admin/users": "Users & Clients",
  "/admin/projects": "All Projects",
  "/admin/monitors": "All Monitors",
  "/admin/settings": "Global Settings",
  "/admin/profile": "Admin Account & Security",
};

function NavbarPageTitle({ defaultTitle }: { defaultTitle: string }) {
  const pathname = usePathname();

  const pageTitle =
    pageTitles[pathname] ||
    (pathname.startsWith("/admin/users/")
      ? "User Details"
      : pathname.startsWith("/admin/")
        ? "Admin Panel"
        : pathname.startsWith("/monitors/")
          ? "Monitor Details"
          : pathname.startsWith("/projects/")
            ? "Project Details"
            : pathname.startsWith("/incidents/")
              ? "Incident Details"
              : pathname.startsWith("/analytics/")
                ? "Analytics"
                : defaultTitle);

  return (
    <h1 className="truncate text-lg font-semibold text-slate-900">
      {pageTitle}
    </h1>
  );
}

export default function Navbar({
  onMenuClick,
  panelRole,
  greetingSlot,
  userMenuSlot,
}: NavbarProps) {
  const defaultTitle = panelRole === "admin" ? "Admin Overview" : "Overview";

  const bellHref =
    panelRole === "admin" ? "/admin/monitors?status=down" : "/incidents";

  return (
    <header className="sticky top-0 z-30 flex h-[70px] w-full items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      {/* Left Section */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={onMenuClick}
          className="shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 lg:hidden"
        >
          <Menu size={21} />
        </button>

        <div className="min-w-0">
          <Suspense
            fallback={
              <h1 className="truncate text-lg font-semibold text-slate-900">
                {defaultTitle}
              </h1>
            }
          >
            <NavbarPageTitle defaultTitle={defaultTitle} />
          </Suspense>

          {greetingSlot}
        </div>
      </div>

      {/* Right Section */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <Link
          href={bellHref}
          aria-label={
            panelRole === "admin" ? "View down monitors" : "View incidents"
          }
          className="relative shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <Bell size={20} />
        </Link>

        <div className="hidden h-8 w-px bg-slate-200 sm:block" />

        {userMenuSlot}
      </div>
    </header>
  );
}
