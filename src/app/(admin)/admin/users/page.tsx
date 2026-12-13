import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import { Loader2 } from "lucide-react";
import AdminUsersClient from "@/components/admin/AdminUsersClient";

export const metadata: Metadata = {
  title: "Admin Users",
  description: "Manage user accounts, roles, and access controls.",
};
import { requirePageUser } from "@/lib/auth/guards";
import { getAdminUsersData } from "@/lib/queries/admin";

interface AdminUsersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function AdminUsersContent({ searchParams }: AdminUsersPageProps) {
  const [user, resolvedParams] = await Promise.all([
    requirePageUser("admin"),
    searchParams,
  ]);

  const rawPage = Array.isArray(resolvedParams.page)
    ? resolvedParams.page[0]
    : resolvedParams.page;
  const rawSearch = Array.isArray(resolvedParams.search)
    ? resolvedParams.search[0]
    : resolvedParams.search;
  const rawRole = Array.isArray(resolvedParams.role)
    ? resolvedParams.role[0]
    : resolvedParams.role;
  const rawStatus = Array.isArray(resolvedParams.status)
    ? resolvedParams.status[0]
    : resolvedParams.status;

  const initialPage = Math.max(1, Number(rawPage || 1) || 1);
  const initialSearch = rawSearch?.trim() || "";
  const initialRole: "all" | "admin" | "client" =
    rawRole === "admin" || rawRole === "client" ? rawRole : "all";
  const initialStatus: "all" | "active" | "disabled" =
    rawStatus === "active" || rawStatus === "disabled" ? rawStatus : "all";

  const result = await getAdminUsersData({
    page: initialPage,
    limit: 15,
    search: initialSearch || undefined,
    role: initialRole,
    status: initialStatus,
  });

  if (!result.ok) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {result.message}
      </div>
    );
  }

  return (
    <ViewTransition>
      <AdminUsersClient
        currentUserId={user.id}
        initialUsers={result.data}
        initialTotal={result.pagination.total}
        initialTotalPages={result.pagination.totalPages}
        initialPage={result.pagination.page}
        initialSearch={initialSearch}
        initialRole={initialRole}
        initialStatus={initialStatus}
        hideHeader
      />
    </ViewTransition>
  );
}

export default function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          User Accounts
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage platform roles, active status, password resets, and session
          revocation.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 size={20} className="animate-spin" />
            Loading user accounts...
          </div>
        }
      >
        <AdminUsersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
