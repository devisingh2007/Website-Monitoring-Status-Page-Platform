import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { Loader2, Plus } from "lucide-react";
import MonitorsListClient from "@/components/monitors/MonitorsListClient";

export const metadata: Metadata = {
  title: "Monitors",
  description: "View and manage website and API uptime monitors.",
};
import { requirePageUser } from "@/lib/auth/guards";
import { getMonitorsList } from "@/lib/queries/monitors";

type MonitorsSearchParams = Promise<{
  page?: string | string[];
  limit?: string | string[];
  search?: string | string[];
  status?: string | string[];
  type?: string | string[];
}>;

function firstParam(value?: string | string[]): string | undefined {
  return typeof value === "string"
    ? value
    : Array.isArray(value)
      ? value[0]
      : undefined;
}

async function MonitorsPageContent({
  searchParams,
}: {
  searchParams: MonitorsSearchParams;
}) {
  const [user, resolvedSearchParams] = await Promise.all([
    requirePageUser("client"),
    searchParams,
  ]);
  const page = Number(firstParam(resolvedSearchParams.page) || 1);
  const limit = Number(firstParam(resolvedSearchParams.limit) || 12);
  const search = firstParam(resolvedSearchParams.search) || "";
  const status = firstParam(resolvedSearchParams.status) || "all";
  const type = firstParam(resolvedSearchParams.type) || "all";

  const result = await getMonitorsList(user, {
    page,
    limit,
    search,
    status,
    type,
  });

  return (
    <ViewTransition>
      <MonitorsListClient
        initialMonitors={result.data}
        initialPagination={result.pagination}
        initialSearch={search}
        initialStatus={status}
        initialType={type}
        hideHeader
      />
    </ViewTransition>
  );
}

export default function MonitorsPage({
  searchParams,
}: {
  searchParams: MonitorsSearchParams;
}) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Monitor Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage and monitor all your websites and APIs.
          </p>
        </div>

        <Link
          href="/monitors/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-blue-700"
        >
          <Plus size={17} />
          Create Monitor
        </Link>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
            <Loader2 size={22} className="animate-spin" />
            Loading monitors...
          </div>
        }
      >
        <MonitorsPageContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
