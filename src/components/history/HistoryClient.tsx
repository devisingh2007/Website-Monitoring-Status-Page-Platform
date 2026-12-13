"use client";

import dynamic from "next/dynamic";
import { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { Globe, RefreshCw } from "lucide-react";
import ErrorBanner from "@/components/ui/ErrorBanner";
import HistoryExecutionsTable from "@/components/history/HistoryExecutionsTable";
import HistoryFiltersBar, {
  HISTORY_TIME_RANGE_OPTIONS,
} from "@/components/history/HistoryFiltersBar";
import HistorySummaryCards from "@/components/history/HistorySummaryCards";
import type {
  CheckHistoryPayload,
  CheckHistoryStatus,
  CheckHistoryTimeRange,
  HistoryCheckEntry,
  HistoryMonitorOption,
  ParsedHistorySearchParams,
} from "@/lib/queries/history";

const CheckDetailsModal = dynamic(() => import("./CheckDetailsModal"), {
  ssr: false,
});

interface HistoryApiResponse extends CheckHistoryPayload {
  success: boolean;
  message?: string;
}

const PAGE_SIZE = 25;

interface HistoryClientProps {
  initialHistory: CheckHistoryPayload;
  initialReferenceMs: number;
  initialFilters?: ParsedHistorySearchParams;
  hideHeader?: boolean;
}

export default function HistoryClient({
  initialHistory,
  initialReferenceMs,
  initialFilters,
  hideHeader = false,
}: HistoryClientProps) {
  const [checks, setChecks] = useState<HistoryCheckEntry[]>(
    initialHistory.data,
  );
  const [monitors, setMonitors] = useState<HistoryMonitorOption[]>(
    initialHistory.monitors,
  );
  const [page, setPage] = useState(
    initialFilters?.page ?? initialHistory.pagination.page ?? 1,
  );
  const [monitorId, setMonitorId] = useState(
    initialFilters?.monitorId ?? "all",
  );
  const [status, setStatus] = useState<"all" | CheckHistoryStatus>(
    initialFilters?.status ?? "all",
  );
  const [timeRange, setTimeRange] = useState<CheckHistoryTimeRange>(
    initialFilters?.range ?? "7d",
  );
  const [requestKey, setRequestKey] = useState(0);
  const [referenceMs, setReferenceMs] = useState<number | null>(
    initialReferenceMs,
  );
  const [selectedCheck, setSelectedCheck] = useState<HistoryCheckEntry | null>(
    null,
  );

  const [pagination, setPagination] = useState(initialHistory.pagination);
  const [summary, setSummary] = useState(initialHistory.summary);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const syncHistoryUrl = (
    nextPage: number,
    nextMonitorId: string,
    nextStatus: "all" | CheckHistoryStatus,
    nextRange: CheckHistoryTimeRange,
  ) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (nextRange !== "7d") params.set("range", nextRange);
    if (nextMonitorId !== "all") params.set("monitorId", nextMonitorId);
    if (nextStatus !== "all") params.set("status", nextStatus);
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/history?${qs}` : "/history");
  };

  useEffect(() => {
    if (requestKey === 0) {
      return;
    }

    const controller = new AbortController();

    const query = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      range: timeRange,
    });
    if (monitorId !== "all") query.set("monitorId", monitorId);
    if (status !== "all") query.set("status", status);

    async function loadHistory() {
      try {
        const response = await fetch(`/api/check-results/history?${query}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result: HistoryApiResponse = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load check history");
        }

        startTransition(() => {
          setChecks(result.data);
          setMonitors(result.monitors);
          setPagination(result.pagination);
          setSummary(result.summary);
          setReferenceMs(Date.now());
          setError("");
          setLoading(false);
        });
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        startTransition(() => {
          setError(
            err instanceof Error ? err.message : "Unable to load history",
          );
          setLoading(false);
        });
      }
    }

    void loadHistory();

    return () => {
      controller.abort();
    };
  }, [monitorId, page, requestKey, status, timeRange]);

  const updateFilter = (
    nextValues: Partial<{
      monitorId: string;
      status: "all" | CheckHistoryStatus;
      range: CheckHistoryTimeRange;
    }>,
  ) => {
    const nextMonitorId = nextValues.monitorId ?? monitorId;
    const nextStatus = nextValues.status ?? status;
    const nextRange = nextValues.range ?? timeRange;

    setLoading(true);
    startTransition(() => {
      setPage(1);
      if (nextValues.monitorId !== undefined) setMonitorId(nextMonitorId);
      if (nextValues.status !== undefined) setStatus(nextStatus);
      if (nextValues.range !== undefined) setTimeRange(nextRange);
      setRequestKey((current) => current + 1);
    });
    syncHistoryUrl(1, nextMonitorId, nextStatus, nextRange);
  };

  const resetFilters = () => {
    setLoading(true);
    startTransition(() => {
      setPage(1);
      setMonitorId("all");
      setStatus("all");
      setTimeRange("7d");
      setRequestKey((current) => current + 1);
    });
    syncHistoryUrl(1, "all", "all", "7d");
  };

  const changePage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > pagination.totalPages) return;
    setLoading(true);
    startTransition(() => {
      setPage(nextPage);
      setRequestKey((current) => current + 1);
    });
    syncHistoryUrl(nextPage, monitorId, status, timeRange);
  };

  const hasCustomFilters =
    monitorId !== "all" || status !== "all" || timeRange !== "7d";

  const activeRangeLabel =
    HISTORY_TIME_RANGE_OPTIONS.find((item) => item.value === timeRange)
      ?.label ?? "Selected range";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {!hideHeader ? (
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

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/monitors"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Globe size={15} className="text-slate-500" aria-hidden="true" />
              View Monitors
            </Link>

            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setRequestKey((current) => current + 1);
              }}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        </header>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRequestKey((current) => current + 1);
            }}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      )}

      <HistorySummaryCards
        summary={summary}
        activeRangeLabel={activeRangeLabel}
      />

      <HistoryFiltersBar
        monitors={monitors}
        monitorId={monitorId}
        status={status}
        timeRange={timeRange}
        hasCustomFilters={hasCustomFilters}
        onUpdateFilter={updateFilter}
        onReset={resetFilters}
      />

      {error && (
        <ErrorBanner
          message={error}
          onRetry={() => {
            setLoading(true);
            setRequestKey((current) => current + 1);
          }}
        />
      )}

      <HistoryExecutionsTable
        checks={checks}
        pagination={pagination}
        page={page}
        loading={loading}
        error={error}
        hasCustomFilters={hasCustomFilters}
        referenceMs={referenceMs}
        onSelectCheck={setSelectedCheck}
        onResetFilters={resetFilters}
        onPageChange={changePage}
      />

      {selectedCheck && (
        <CheckDetailsModal
          selectedCheck={selectedCheck}
          onClose={() => setSelectedCheck(null)}
        />
      )}
    </div>
  );
}
