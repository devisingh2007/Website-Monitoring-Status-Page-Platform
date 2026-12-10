"use client";

import type { AuthenticatedUser } from "@/lib/auth/guards";
import AdminSidebar from "./AdminSidebar";
import DashboardLayout from "./DashboardLayout";

interface AdminDashboardLayoutProps {
  children: React.ReactNode;
  user: AuthenticatedUser;
}

/**
 * Renders the admin console layout without bundling client sidebar polling logic.
 */
export default function AdminDashboardLayout({
  children,
  user,
}: AdminDashboardLayoutProps) {
  return (
    <DashboardLayout
      user={user}
      renderSidebar={({ collapsed, onToggle }) => (
        <AdminSidebar collapsed={collapsed} onToggle={onToggle} />
      )}
    >
      {children}
    </DashboardLayout>
  );
}
