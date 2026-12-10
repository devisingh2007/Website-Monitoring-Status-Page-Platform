"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Shield,
  UserCog,
} from "lucide-react";
import type { AuthenticatedUser } from "@/lib/auth/guards";

interface NavbarProps {
  onMenuClick: () => void;
  user: AuthenticatedUser;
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function Navbar({ onMenuClick, user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;

    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    try {
      setLoggingOut(true);
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setMenuOpen(false);
      router.replace("/login");
      router.refresh();
    }
  }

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
                : "Overview");

  const initials = getInitials(user.name);
  const roleLabel = user.role === "admin" ? "Admin" : "Client";
  const profileHref = user.role === "admin" ? "/admin/profile" : "/profile";
  const bellHref =
    user.role === "admin" ? "/admin/monitors?status=down" : "/incidents";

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
          <h1 className="truncate text-lg font-semibold text-slate-900">
            {pageTitle}
          </h1>

          <p className="hidden text-xs text-slate-500 sm:block">
            Welcome back, {user.name}
          </p>
        </div>
      </div>

      {/* Right Section */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <Link
          href={bellHref}
          aria-label={
            user.role === "admin" ? "View down monitors" : "View incidents"
          }
          className="relative shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <Bell size={20} />
        </Link>

        <div className="hidden h-8 w-px bg-slate-200 sm:block" />

        {/* Account Menu */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label="Account menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex shrink-0 items-center gap-2 rounded-lg p-1.5 transition hover:bg-slate-50"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
              {initials}
            </div>

            <div className="hidden max-w-36 text-left sm:block">
              <p className="truncate text-sm font-medium text-slate-800">
                {user.name}
              </p>

              <p className="text-xs text-slate-500">{roleLabel} Panel</p>
            </div>

            <ChevronDown
              size={16}
              className={`hidden text-slate-400 transition-transform sm:block ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
              <div className="border-b border-slate-100 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {user.name}
                  </p>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      user.role === "admin"
                        ? "bg-blue-50 text-blue-700"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    <Shield size={10} />
                    {roleLabel}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {user.email}
                </p>
              </div>

              <div className="py-1">
                <Link
                  href={profileHref}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  <UserCog size={16} className="text-slate-400" />
                  Account &amp; Security
                </Link>
              </div>

              <div className="border-t border-slate-100 pt-1">
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                >
                  <LogOut size={16} />
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
