import type { Metadata } from "next";
import { Suspense } from "react";
import mongoose from "mongoose";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Admin Projects",
  description: "Review and reassign workspace projects across owners.",
};
import AdminProjectsClient from "@/components/admin/AdminProjectsClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getAdminProjectsData } from "@/lib/queries/admin";

interface AdminProjectsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function AdminProjectsContent({
  searchParams,
}: AdminProjectsPageProps) {
  const [, resolvedParams] = await Promise.all([
    requirePageUser("admin"),
    searchParams,
  ]);

  const rawOwner = Array.isArray(resolvedParams.owner)
    ? resolvedParams.owner[0]
    : resolvedParams.owner;
  const initialOwner =
    rawOwner === "unassigned" ||
    (rawOwner && mongoose.Types.ObjectId.isValid(rawOwner))
      ? rawOwner
      : "all";

  const result = await getAdminProjectsData({
    page: 1,
    limit: 15,
    owner: initialOwner,
    includeOwners: true,
  });

  if (!result.ok) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {result.message}
      </div>
    );
  }

  return (
    <AdminProjectsClient
      key={initialOwner}
      initialProjects={result.data}
      initialOwners={result.owners ?? []}
      initialTotal={result.pagination.total}
      initialTotalPages={result.pagination.totalPages}
      initialOwner={initialOwner}
    />
  );
}

export default function AdminProjectsPage({
  searchParams,
}: AdminProjectsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 size={20} className="animate-spin" />
          Loading global projects...
        </div>
      }
    >
      <AdminProjectsContent searchParams={searchParams} />
    </Suspense>
  );
}
