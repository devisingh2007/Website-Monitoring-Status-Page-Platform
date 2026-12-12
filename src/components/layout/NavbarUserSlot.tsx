import { requirePageUser } from "@/lib/auth/guards";
import type { UserRole } from "@/models/User";
import NavbarAccountMenu from "./NavbarAccountMenu";

/**
 * Streams the authenticated greeting line without blocking the layout shell.
 */
export async function NavbarUserGreeting({
  requiredRole,
}: {
  requiredRole: UserRole;
}) {
  const user = await requirePageUser(requiredRole);

  return (
    <p className="hidden text-xs text-slate-500 sm:block">
      Welcome back, {user.name}
    </p>
  );
}

/**
 * Streams the navbar account menu and enforces layout-level role access.
 */
export async function NavbarUserMenu({
  requiredRole,
}: {
  requiredRole: UserRole;
}) {
  const user = await requirePageUser(requiredRole);

  return <NavbarAccountMenu user={user} />;
}

export function NavbarGreetingSkeleton() {
  return (
    <span
      aria-hidden
      className="mt-1 hidden h-3.5 w-36 animate-pulse rounded bg-slate-100 sm:block"
    />
  );
}

export function NavbarMenuSkeleton() {
  return (
    <div aria-hidden className="flex items-center gap-2 p-1.5">
      <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
      <div className="hidden space-y-1 sm:block">
        <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-16 animate-pulse rounded bg-slate-100" />
      </div>
    </div>
  );
}
