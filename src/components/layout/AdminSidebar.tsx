"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  Monitor,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";

const adminNavigation = [
  {
    title: "ADMINISTRATION",
    items: [
      { name: "Overview", href: "/admin", icon: LayoutDashboard, exact: true },
      {
        name: "Users & Clients",
        href: "/admin/users",
        icon: Users,
        exact: false,
      },
    ],
  },
  {
    title: "PLATFORM",
    items: [
      {
        name: "All Projects",
        href: "/admin/projects",
        icon: FolderKanban,
        exact: false,
      },
      {
        name: "All Monitors",
        href: "/admin/monitors",
        icon: Monitor,
        exact: false,
      },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      {
        name: "Global Settings",
        href: "/admin/settings",
        icon: Settings,
        exact: false,
      },
      {
        name: "Account & Security",
        href: "/admin/profile",
        icon: UserCog,
        exact: false,
      },
    ],
  },
];

interface AdminSidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export default function AdminSidebar({
  collapsed = false,
  onToggle,
}: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(280px,85vw)] shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-[width] duration-200 ${
        collapsed ? "lg:w-20" : "lg:w-70"
      }`}
    >
      {/* Logo */}
      <div
        className={`flex h-17.5 shrink-0 items-center border-b border-slate-200 ${
          collapsed ? "justify-center px-2" : "justify-between px-5"
        }`}
      >
        <Link
          href="/admin"
          title={collapsed ? "Admin Console" : undefined}
          className={`flex min-w-0 items-center gap-3 ${
            collapsed ? "lg:justify-center" : ""
          }`}
        >
          <div className="relative h-11 w-11 shrink-0">
            <Image
              src="/ArgusSiteSentinel-logo.png"
              alt="ArgusSiteSentinel logo"
              fill
              loading="eager"
              sizes="44px"
              className="object-contain"
            />
          </div>

          <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
            <span className="block truncate text-[17px] font-bold tracking-tight text-slate-900">
              ArgusSiteSentinel
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-blue-700 uppercase">
              <ShieldCheck size={11} />
              Admin Panel
            </span>
          </div>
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
      <nav
        className={`min-h-0 flex-1 space-y-7 overflow-y-auto py-6 ${
          collapsed ? "px-2" : "px-4.25"
        }`}
      >
        {adminNavigation.map((group) => (
          <div key={group.title}>
            <p
              className={`mb-3 px-3 text-[11px] font-semibold tracking-wider text-slate-400 ${
                collapsed ? "lg:hidden" : ""
              }`}
            >
              {group.title}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.name : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-all ${
                      collapsed ? "lg:justify-center" : ""
                    } ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={19} strokeWidth={1.8} className="shrink-0" />
                    <span className={collapsed ? "lg:hidden" : ""}>
                      {item.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Brand Card */}
      <div
        className={`shrink-0 border-t border-slate-200 p-4.25 ${
          collapsed ? "lg:hidden" : ""
        }`}
      >
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3">
          <p className="text-xs font-semibold text-blue-900">Admin Console</p>
          <p className="mt-1 text-xs text-blue-700">
            Platform Users, Projects &amp; System Health
          </p>
        </div>
      </div>
    </aside>
  );
}
