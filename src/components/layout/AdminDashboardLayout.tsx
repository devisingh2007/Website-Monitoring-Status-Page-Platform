"use client";

import AdminSidebar from "./AdminSidebar";
import DashboardLayout from "./DashboardLayout";

interface AdminDashboardLayoutProps {
  children: React.ReactNode;
  greetingSlot: React.ReactNode;
  userMenuSlot: React.ReactNode;
}

/**
 * Renders the admin console shell immediately while user info streams into navbar slots.
 */
export default function AdminDashboardLayout({
  children,
  greetingSlot,
  userMenuSlot,
}: AdminDashboardLayoutProps) {
  return (
    <DashboardLayout
      panelRole="admin"
      greetingSlot={greetingSlot}
      userMenuSlot={userMenuSlot}
      renderSidebar={({ collapsed, onToggle }) => (
        <AdminSidebar collapsed={collapsed} onToggle={onToggle} />
      )}
    >
      {children}
    </DashboardLayout>
  );
}
