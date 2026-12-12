import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import AdminUsersClient from "@/components/admin/AdminUsersClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getAdminUsersData } from "@/lib/queries/admin";

async function AdminUsersContent() {
  const user = await requirePageUser("admin");
  const result = await getAdminUsersData({ page: 1, limit: 15 });

  if (!result.ok) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {result.message}
      </div>
    );
  }

  return (
    <AdminUsersClient
      currentUserId={user.id}
      initialUsers={result.data}
      initialTotal={result.pagination.total}
      initialTotalPages={result.pagination.totalPages}
    />
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 size={20} className="animate-spin" />
          Loading user accounts...
        </div>
      }
    >
      <AdminUsersContent />
    </Suspense>
  );
}
