import { Suspense } from "react";
import { redirect } from "next/navigation";
import AdminDashboardLayout from "@/components/layout/AdminDashboardLayout";
import DashboardSkeleton from "@/components/layout/DashboardSkeleton";
import { getCurrentUser } from "@/lib/auth/guards";

async function AuthenticatedAdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  return <AdminDashboardLayout user={user}>{children}</AdminDashboardLayout>;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton label="Loading admin console..." />}>
      <AuthenticatedAdminShell>{children}</AuthenticatedAdminShell>
    </Suspense>
  );
}
