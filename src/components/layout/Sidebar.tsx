
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  BarChart3,
  FolderKanban,
  Monitor,
  AlertTriangle,
  History,
  Settings,
  UserCog,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { UserRole } from "@/models";

function getNavigation(userRole: UserRole) {
  return [
    {
      title: "OVERVIEW",
      items: [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { name: "Analytics", href: "/analytics", icon: BarChart3 },
      ],
    },
    {
      title: "MONITORING",
      items: [
        { name: "Projects", href: "/projects", icon: FolderKanban },
        { name: "Monitors", href: "/monitors", icon: Monitor },
        { name: "Incidents", href: "/incidents", icon: AlertTriangle },
        { name: "Check History", href: "/history", icon: History },
      ],
    },
    {
      title: "ACCOUNT",
      items: [
        { name: "Account & Security", href: "/profile", icon: UserCog },
        ...(userRole === "admin"
          ? [{ name: "Settings", href: "/settings", icon: Settings }]
          : []),
      ],
    },
  ];
}

interface SidebarProps {
  userRole?: UserRole;
  collapsed?: boolean;
  onToggle?: () => void;
}

export default function Sidebar({
  userRole = "client",
  collapsed = false,
  onToggle,
}: SidebarProps) {
  const pathname = usePathname();
  const [openIncidentCount, setOpenIncidentCount] = useState(0);
  const navigation = getNavigation(userRole);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    Promise.all(
      ["investigating", "identified", "monitoring"].map(async (status) => {
        const response = await fetch(
          `/api/incidents?status=${status}&page=1&limit=1`,
          { cache: "no-store", signal: controller.signal }
        );
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load incidents");
        }

        return result.pagination.total as number;
      })
    )
      .then((counts) => {
        if (isCurrent) {
          setOpenIncidentCount(counts.reduce((total, count) => total + count, 0));
        }
      })
      .catch(() => {
        if (isCurrent) setOpenIncidentCount(0);
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [pathname]);

  return (
    <aside className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(280px,85vw)] shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-[width] duration-200 ${collapsed ? "lg:w-20" : "lg:w-70"}`}>
      {/* Logo */}
      <div className={`flex h-17.5 shrink-0 items-center border-b border-slate-200 ${collapsed ? "justify-center px-2" : "justify-between px-5"}`}>
        <Link
          href="/dashboard"
          title={collapsed ? "ArgusSiteSentinel" : undefined}
          className={`flex min-w-0 items-center gap-3 ${collapsed ? "lg:justify-center" : ""}`}
        >
          <div className="relative h-11 w-11 shrink-0">
            <Image
              src="/ArgusSiteSentinel-logo.png"
              alt="ArgusSiteSentinel logo"
              fill
              priority
              sizes="44px"
              className="object-contain"
            />
          </div>

          <span className={`truncate text-[17px] font-bold tracking-tight text-slate-900 ${collapsed ? "lg:hidden" : ""}`}>
            ArgusSiteSentinel
          </span>
        </Link>

        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="ml-2 shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            {collapsed ? <ChevronRight size={19} /> : <ChevronLeft size={19} />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className={`min-h-0 flex-1 space-y-7 overflow-y-auto py-6 ${collapsed ? "px-2" : "px-4.25"}`}>
        {navigation.map((group) => (
          <div key={group.title}>
            <p className={`mb-3 px-3 text-[11px] font-semibold tracking-wider text-slate-400 ${collapsed ? "lg:hidden" : ""}`}>
              {group.title}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.name : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-all ${collapsed ? "lg:justify-center" : ""} ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={19} strokeWidth={1.8} className="shrink-0" />

                    <span className={collapsed ? "lg:hidden" : ""}>{item.name}</span>

                    {item.name === "Incidents" && openIncidentCount > 0 && (
                      <span className={`ml-auto rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-600 ${collapsed ? "lg:hidden" : ""}`}>
                        {openIncidentCount > 99 ? "99+" : openIncidentCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Brand Card */}
      <div className={`shrink-0 border-t border-slate-200 p-4.25 ${collapsed ? "lg:hidden" : ""}`}>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-800">
            ArgusSiteSentinel
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Website Monitoring Platform
          </p>
        </div>
      </div>
    </aside>
  );
}
