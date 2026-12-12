import { Suspense } from "react";
import type { Metadata } from "next";
import ClientDashboardLayout from "@/components/layout/ClientDashboardLayout";
import {
  NavbarGreetingSkeleton,
  NavbarMenuSkeleton,
  NavbarUserGreeting,
  NavbarUserMenu,
} from "@/components/layout/NavbarUserSlot";
import SidebarIncidentBadge from "@/components/layout/SidebarIncidentBadge";

export const ensureStatic = "shell";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClientDashboardLayout
      greetingSlot={
        <Suspense fallback={<NavbarGreetingSkeleton />}>
          <NavbarUserGreeting requiredRole="client" />
        </Suspense>
      }
      userMenuSlot={
        <Suspense fallback={<NavbarMenuSkeleton />}>
          <NavbarUserMenu requiredRole="client" />
        </Suspense>
      }
      incidentBadgeSlot={
        <Suspense fallback={null}>
          <SidebarIncidentBadge />
        </Suspense>
      }
    >
      {children}
    </ClientDashboardLayout>
  );
}
