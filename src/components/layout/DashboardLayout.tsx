"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { UserRole } from "@/models/User";
import Navbar from "./Navbar";

export interface SidebarRenderProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

interface DashboardLayoutProps {
  children: React.ReactNode;
  panelRole: UserRole;
  greetingSlot: React.ReactNode;
  userMenuSlot: React.ReactNode;
  renderSidebar: (props: SidebarRenderProps) => React.ReactNode;
}

/**
 * Provides the shared responsive shell with collapsible desktop sidebar, mobile drawer, and top navbar.
 */
export default function DashboardLayout({
  children,
  panelRole,
  greetingSlot,
  userMenuSlot,
  renderSidebar,
}: DashboardLayoutProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);

  return (
    <div className="min-h-dvh bg-slate-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-xl focus:bg-blue-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        {renderSidebar({
          collapsed: desktopSidebarCollapsed,
          onToggle: () => setDesktopSidebarCollapsed((collapsed) => !collapsed),
        })}
      </div>

      {/* Mobile Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={() => setMobileSidebarOpen(false)}
            className="absolute inset-0 bg-slate-950/40"
          />

          <div className="relative h-full w-[min(280px,85vw)] max-w-[85vw] shadow-xl">
            <button
              type="button"
              aria-label="Close sidebar"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute right-3 top-4 z-50 rounded-lg bg-white p-2 text-slate-500"
            >
              <X size={19} aria-hidden="true" />
            </button>

            {renderSidebar({})}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div
        className={`min-h-dvh min-w-0 transition-[margin] duration-200 ${
          desktopSidebarCollapsed ? "lg:ml-20" : "lg:ml-70"
        }`}
      >
        <Navbar
          panelRole={panelRole}
          greetingSlot={greetingSlot}
          userMenuSlot={userMenuSlot}
          onMenuClick={() => setMobileSidebarOpen(true)}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 p-5 outline-none sm:p-6 lg:p-8"
        >
          {children}
        </main>

        <footer className="border-t border-slate-200/80 px-5 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>ArgusSiteSentinel</span>
            <nav aria-label="Footer" className="flex items-center gap-4">
              <Link
                href="/privacy"
                className="hover:text-slate-700 hover:underline"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="hover:text-slate-700 hover:underline"
              >
                Terms of Service
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
