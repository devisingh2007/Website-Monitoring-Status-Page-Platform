import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import AdminMonitorsClient from "@/components/admin/AdminMonitorsClient";

export const metadata: Metadata = {
  title: "Admin Monitors",
  description: "Inspect and manage all workspace monitors across users.",
};
import { requirePageUser } from "@/lib/auth/guards";
import { getAdminMonitorsData } from "@/lib/queries/admin";

type MonitorStatusFilter = "all" | "operational" | "down" | "paused";

const VALID_STATUSES = new Set<MonitorStatusFilter>([
  "operational",
  "down",
  "paused",
]);

interface AdminMonitorsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function AdminMonitorsContent({
  searchParams,
}: AdminMonitorsPageProps) {
  const [, resolvedParams] = await Promise.all([
    requirePageUser("admin"),
    searchParams,
  ]);

  const rawStatus = Array.isArray(resolvedParams.status)
    ? resolvedParams.status[0]
    : resolvedParams.status;
  const rawSearch = Array.isArray(resolvedParams.search)
    ? resolvedParams.search[0]
    : resolvedParams.search;
  const rawPage = Array.isArray(resolvedParams.page)
    ? resolvedParams.page[0]
    : resolvedParams.page;

  const initialPage = Math.max(1, Number(rawPage || 1) || 1);
  const initialSearch = rawSearch?.trim() || "";
  const initialStatus: MonitorStatusFilter =
    rawStatus && VALID_STATUSES.has(rawStatus as MonitorStatusFilter)
      ? (rawStatus as MonitorStatusFilter)
      : "all";

  const result = await getAdminMonitorsData({
    page: initialPage,
    limit: 15,
    search: initialSearch || undefined,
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
    <AdminMonitorsClient
      key={`${initialStatus}-${initialPage}`}
      initialMonitors={result.data}
      initialTotal={result.pagination.total}
      initialTotalPages={result.pagination.totalPages}
      initialPage={result.pagination.page}
      initialSearch={initialSearch}
      initialStatus={initialStatus}
    />
  );
}

export default function AdminMonitorsPage({
  searchParams,
}: AdminMonitorsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 size={20} className="animate-spin" />
          Loading global monitors...
        </div>
      }
    >
      <AdminMonitorsContent searchParams={searchParams} />
    </Suspense>
  );
}
