import { Suspense } from "react";
import type { Metadata } from "next";
import AdminDashboardLayout from "@/components/layout/AdminDashboardLayout";
import {
  NavbarGreetingSkeleton,
  NavbarMenuSkeleton,
  NavbarUserGreeting,
  NavbarUserMenu,
} from "@/components/layout/NavbarUserSlot";

export const ensureStatic = "shell";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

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
