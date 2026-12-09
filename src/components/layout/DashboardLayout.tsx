"use client";

import { useState, Suspense } from "react";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import Sidebar from "./Sidebar";
import AdminSidebar from "./AdminSidebar";
import Navbar from "./Navbar";
import { X } from "lucide-react";

interface DashboardLayoutProps {
  children: React.ReactNode;
  user: AuthenticatedUser;
  panel?: "client" | "admin";
}

export default function DashboardLayout({
  children,
  user,
  panel = "client",
}: DashboardLayoutProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);

  return (
    <div className="min-h-dvh bg-slate-50">

      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Suspense fallback={
            <div className="h-dvh w-70 bg-white" />
          }
        >
          {panel === "admin" ? (
            <AdminSidebar
              collapsed={desktopSidebarCollapsed}
              onToggle={() =>
                setDesktopSidebarCollapsed((collapsed) => !collapsed)
              }
            />
          ) : (
            <Sidebar
              userRole={user.role}
              collapsed={desktopSidebarCollapsed}
              onToggle={() =>
                setDesktopSidebarCollapsed((collapsed) => !collapsed)
              }
            />
          )}
        </Suspense>
      </div>

      {/* Mobile Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">

          {/* Overlay */}
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={() => setMobileSidebarOpen(false)}
            className="absolute inset-0 bg-slate-950/40"
          />

          {/* Sidebar */}
          <div className="relative h-full w-[min(280px,85vw)] max-w-[85vw] shadow-xl">

            <button
              type="button"
              aria-label="Close sidebar"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute right-3 top-4 z-50 rounded-lg bg-white p-2 text-slate-500"
            >
              <X size={19} />
            </button>

            <Suspense
              fallback={
                <div className="h-full w-full bg-white" />
              }
            >
              {panel === "admin" ? (
                <AdminSidebar />
              ) : (
                <Sidebar userRole={user.role} />
              )}
            </Suspense>

          </div>
        </div>
      )}

      {/* Main Content */}
      <div className={`min-h-dvh min-w-0 transition-[margin] duration-200 ${desktopSidebarCollapsed ? "lg:ml-20" : "lg:ml-70"}`}>

        {/* Navbar */}
        <Suspense
          fallback={<div className="h-16 bg-white" />}
        >
          <Navbar user={user} onMenuClick={() => setMobileSidebarOpen(true)} />
        </Suspense>

        {/* Page Content */}
        <main className="min-w-0 p-5 sm:p-6 lg:p-8">
          {children}
        </main>

      </div>
    </div>
  );
}
