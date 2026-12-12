"use client";

import DashboardLayout from "./DashboardLayout";
import Sidebar from "./Sidebar";

interface ClientDashboardLayoutProps {
  children: React.ReactNode;
  greetingSlot: React.ReactNode;
  userMenuSlot: React.ReactNode;
  incidentBadgeSlot: React.ReactNode;
}

/**
 * Renders the client workspace shell immediately while user info and incident counts stream into slots.
 */
export default function ClientDashboardLayout({
  children,
  greetingSlot,
  userMenuSlot,
  incidentBadgeSlot,
}: ClientDashboardLayoutProps) {
  return (
    <DashboardLayout
      panelRole="client"
      greetingSlot={greetingSlot}
      userMenuSlot={userMenuSlot}
      renderSidebar={({ collapsed, onToggle }) => (
        <Sidebar
          collapsed={collapsed}
          onToggle={onToggle}
          incidentBadge={incidentBadgeSlot}
        />
      )}
    >
      {children}
    </DashboardLayout>
  );
}
