"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import DashboardLayout from "./DashboardLayout";
import Sidebar from "./Sidebar";

interface ClientDashboardLayoutProps {
  children: React.ReactNode;
  user: AuthenticatedUser;
  initialOpenIncidentCount?: number;
}

/**
 * Renders the client workspace shell and keeps the sidebar open-incident badge updated.
 */
export default function ClientDashboardLayout({
  children,
  user,
  initialOpenIncidentCount,
}: ClientDashboardLayoutProps) {
  const pathname = usePathname();
  const [openIncidentCount, setOpenIncidentCount] = useState(
    initialOpenIncidentCount ?? 0,
  );
  const hasSkippedInitialFetchRef = useRef(
    initialOpenIncidentCount !== undefined,
  );

  const refreshOpenIncidentCount = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/incidents?status=open&countOnly=true", {
        cache: "no-store",
        signal,
      });
      const result = await response.json();
      if (response.ok && result.success) {
        setOpenIncidentCount(result.pagination?.total ?? 0);
      }
    } catch {
      // Keep the previous badge count if navigation aborts or the request fails cleanly.
    }
  }, []);

  useEffect(() => {
    if (hasSkippedInitialFetchRef.current) {
      hasSkippedInitialFetchRef.current = false;
      return;
    }

    const controller = new AbortController();
    void refreshOpenIncidentCount(controller.signal);

    return () => {
      controller.abort();
    };
  }, [pathname, refreshOpenIncidentCount]);

  useEffect(() => {
    function handleIncidentsChanged() {
      void refreshOpenIncidentCount();
    }

    window.addEventListener("argus:incidents-changed", handleIncidentsChanged);
    return () => {
      window.removeEventListener(
        "argus:incidents-changed",
        handleIncidentsChanged,
      );
    };
  }, [refreshOpenIncidentCount]);

  return (
    <DashboardLayout
      user={user}
      renderSidebar={({ collapsed, onToggle }) => (
        <Sidebar
          collapsed={collapsed}
          onToggle={onToggle}
          openIncidentCount={openIncidentCount}
        />
      )}
    >
      {children}
    </DashboardLayout>
  );
}
