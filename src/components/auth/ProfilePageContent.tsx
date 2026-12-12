import { redirect } from "next/navigation";
import AccountSecurityPanel from "@/components/auth/AccountSecurityPanel";
import { getCurrentUser } from "@/lib/auth/guards";
import type { UserRole } from "@/models/User";

interface ProfilePageContentProps {
  requiredRole: UserRole;
  hideHeader?: boolean;
}

/**
 * Loads the authenticated user's profile on the server before rendering account security controls.
 */
export default async function ProfilePageContent({
  requiredRole,
  hideHeader = false,
}: ProfilePageContentProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== requiredRole) {
    redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }

  return (
    <AccountSecurityPanel initialProfile={user} hideHeader={hideHeader} />
  );
}
