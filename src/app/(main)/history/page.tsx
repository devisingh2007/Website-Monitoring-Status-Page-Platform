import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import { navigation } from "next/cache";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Check History",
  description:
    "Browse historical HTTP check results, status codes, and failures.",
};
import { Globe, RefreshCw } from "lucide-react";
import HistoryClient from "@/components/history/HistoryClient";
import { requirePageUser } from "@/lib/auth/guards";
import {
  getCheckHistoryData,
  parseHistorySearchParams,
} from "@/lib/queries/history";

type HistorySearchParamsPromise = Promise<
  Record<string, string | string[] | undefined>
>;

async function HistoryContent({
  searchParams,
}: {
  searchParams: HistorySearchParamsPromise;
}) {
  await navigation();

  const [user, rawSearchParams] = await Promise.all([
    requirePageUser("client"),
    searchParams,
  ]);

  const parsed = parseHistorySearchParams(rawSearchParams);
  const result = await getCheckHistoryData(user, parsed);

  const initialHistory = result.ok
    ? {
        data: result.data,
        monitors: result.monitors,
        pagination: result.pagination,
        summary: result.summary,
      }
    : {
        data: [],
        monitors: [],
        pagination: {
          page: parsed.page,
          limit: parsed.limit,
          total: 0,
          totalPages: 0,
        },
        summary: {
          total: 0,
          successes: 0,
          failures: 0,
          averageResponseTime: null,
        },
      };

  const filterKey = `${parsed.range}:${parsed.monitorId}:${parsed.status}:${parsed.page}:${parsed.limit}`;

  return (
    <ViewTransition>
      <HistoryClient
        key={filterKey}
        initialHistory={initialHistory}
        initialReferenceMs={result.generatedAt}
        initialFilters={parsed}
        hideHeader
      />
    </ViewTransition>
  );
}

export default function HistoryPage({
  searchParams,
}: {
  searchParams: HistorySearchParamsPromise;
}) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Monitoring Logs
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Check History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect HTTP status codes, response latencies, and failure logs
            across your monitors.
          </p>
        </div>

        <Link
          href="/monitors"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <Globe size={15} className="text-slate-500" />
          View Monitors
        </Link>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center">
            <RefreshCw className="h-7 w-7 animate-spin text-blue-600" />
          </div>
        }
      >
        <HistoryContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
