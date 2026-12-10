import { Suspense } from "react";
import { redirect } from "next/navigation";
import ClientDashboardLayout from "@/components/layout/ClientDashboardLayout";
import DashboardSkeleton from "@/components/layout/DashboardSkeleton";
import { getCurrentUser } from "@/lib/auth/guards";
import { getOpenIncidentCount } from "@/lib/queries/incidents";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  const openIncidentCount = await getOpenIncidentCount(user);

  return (
    <ClientDashboardLayout
      user={user}
      initialOpenIncidentCount={openIncidentCount}
    >
      {children}
    </ClientDashboardLayout>
  );
}

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton label="Loading workspace..." />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
