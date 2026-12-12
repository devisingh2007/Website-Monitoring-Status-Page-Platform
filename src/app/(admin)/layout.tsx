import { Suspense } from "react";
import AdminDashboardLayout from "@/components/layout/AdminDashboardLayout";
import {
  NavbarGreetingSkeleton,
  NavbarMenuSkeleton,
  NavbarUserGreeting,
  NavbarUserMenu,
} from "@/components/layout/NavbarUserSlot";

export const ensureStatic = "shell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminDashboardLayout
      greetingSlot={
        <Suspense fallback={<NavbarGreetingSkeleton />}>
          <NavbarUserGreeting requiredRole="admin" />
        </Suspense>
      }
      userMenuSlot={
        <Suspense fallback={<NavbarMenuSkeleton />}>
          <NavbarUserMenu requiredRole="admin" />
        </Suspense>
      }
    >
      {children}
    </AdminDashboardLayout>
  );
}
