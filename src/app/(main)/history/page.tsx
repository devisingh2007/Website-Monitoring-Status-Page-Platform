"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Eye,
  Filter,
  Gauge,
  Globe,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";

type CheckStatus = "success" | "failure";
type TimeRange = "24h" | "7d" | "30d" | "all";

interface HistoryMonitor {
  _id: string;
  name: string;
  url: string;
}

interface CheckEntry {
  _id: string;
  status: CheckStatus;
  statusCode: number | null;
  responseTime: number | null;
  errorMessage: string;
  checkedAt: string;
  monitorId: HistoryMonitor | null;
}

interface HistoryResponse {
  success: boolean;
  message?: string;
  data: CheckEntry[];
  monitors: HistoryMonitor[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    total: number;
    successes: number;
    failures: number;
    averageResponseTime: number | null;
  };
}

const PAGE_SIZE = 25;

const TIME_RANGE_OPTIONS: Array<{ label: string; shortLabel: string; value: TimeRange }> = [
  { label: "Last 24 hours", shortLabel: "24h", value: "24h" },
  { label: "Last 7 days", shortLabel: "7d", value: "7d" },
  { label: "Last 30 days", shortLabel: "30d", value: "30d" },
  { label: "All time", shortLabel: "All", value: "all" },
];

const STATUS_OPTIONS: Array<{ label: string; value: "all" | CheckStatus }> = [
  { label: "All", value: "all" },
  { label: "Success", value: "success" },
  { label: "Failure", value: "failure" },
];

function formatDate(date: string) {
  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRelativeTime(date: string, referenceMs: number | null): string {
  if (referenceMs === null) return "";
  const ts = new Date(date).getTime();
  if (!Number.isFinite(ts)) return "";

  const diffSec = Math.max(0, Math.floor((referenceMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function getHttpCodeStyle(code: number | null): string {
  if (code === null) return "bg-slate-100 text-slate-500";
  if (code >= 200 && code < 300) return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15";
  if (code >= 300 && code < 400) return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/15";
  if (code >= 400 && code < 500) return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15";
  return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15";
}

function getLatencyColor(ms: number | null): string {
  if (ms === null) return "text-slate-400";
  if (ms < 300) return "text-emerald-700 font-semibold";
  if (ms < 1000) return "text-slate-700 font-medium";
  return "text-amber-700 font-semibold";
}

export default function HistoryPage() {
  const [checks, setChecks] = useState<CheckEntry[]>([]);
  const [monitors, setMonitors] = useState<HistoryMonitor[]>([]);
  const [page, setPage] = useState(1);
  const [monitorId, setMonitorId] = useState("all");
  const [status, setStatus] = useState<"all" | CheckStatus>("all");
  const [timeRange, setTimeRange] = useState<TimeRange>("7d");
  const [refreshKey, setRefreshKey] = useState(0);
  const [referenceMs, setReferenceMs] = useState<number | null>(null);
  const [selectedCheck, setSelectedCheck] = useState<CheckEntry | null>(null);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [summary, setSummary] = useState<HistoryResponse["summary"]>({
    total: 0,
    successes: 0,
    failures: 0,
    averageResponseTime: null,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getHistory = useCallback(
    async (signal: AbortSignal) => {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        range: timeRange,
      });
      if (monitorId !== "all") query.set("monitorId", monitorId);
      if (status !== "all") query.set("status", status);

      try {
        const response = await fetch(`/api/check-results/history?${query}`, {
          cache: "no-store",
          signal,
        });
        const result: HistoryResponse = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load check history");
        }

        return result;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        throw err;
      }
    },
    [monitorId, page, status, timeRange],
  );

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    getHistory(controller.signal)
      .then((result) => {
        if (!isCurrent || !result) return;
        setChecks(result.data);
        setMonitors(result.monitors);
        setPagination(result.pagination);
        setSummary(result.summary);
        setReferenceMs(Date.now());
        setError("");
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        setError(err instanceof Error ? err.message : "Unable to load history");
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [getHistory, refreshKey]);

  useEffect(() => {
    if (!selectedCheck) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedCheck(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedCheck]);

  const updateFilter = (update: () => void) => {
    setLoading(true);
    setPage(1);
    update();
  };

  const resetFilters = () => {
    setLoading(true);
    setPage(1);
    setMonitorId("all");
    setStatus("all");
    setTimeRange("7d");
  };

  const changePage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > pagination.totalPages) return;
    setLoading(true);
    setPage(nextPage);
  };

  const hasCustomFilters =
    monitorId !== "all" || status !== "all" || timeRange !== "7d";

  const successRate = summary.total
    ? Number(((summary.successes / summary.total) * 100).toFixed(1))
    : null;

  const avgResponse =
    summary.averageResponseTime !== null
      ? Math.round(summary.averageResponseTime)
      : null;

  const activeRangeLabel =
    TIME_RANGE_OPTIONS.find((item) => item.value === timeRange)?.label ??
    "Selected range";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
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
            <Globe size={15} className="text-slate-500" />
            View Monitors
          </Link>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRefreshKey((current) => current + 1);
            }}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </header>

      {/* Summary Cards */}
      <section
        aria-label="Check history summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Checks</p>
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <Activity size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            {summary.total.toLocaleString("en-IN")}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">{activeRangeLabel}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Success Rate</p>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <CheckCircle2 size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            {successRate === null ? "—" : `${successRate}%`}
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${successRate ?? 0}%` }}
              />
            </div>
            <span className="text-xs font-medium text-emerald-700">
              {summary.successes.toLocaleString("en-IN")} passed
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Failed Checks</p>
            <div className="rounded-xl bg-red-50 p-2.5 text-red-600">
              <XCircle size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            {summary.failures.toLocaleString("en-IN")}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {summary.total > 0
              ? `${((summary.failures / summary.total) * 100).toFixed(1)}% failure rate`
              : "No checks recorded"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Avg. Response Time
            </p>
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
              <Gauge size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            {avgResponse === null ? "—" : `${avgResponse} ms`}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {avgResponse === null
              ? "Waiting for response metrics"
              : avgResponse < 300
                ? "Healthy latency"
                : avgResponse < 1000
                  ? "Moderate latency"
                  : "High latency detected"}
          </p>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Monitor Dropdown & Status Pills */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Filter
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                aria-label="Filter by monitor"
                value={monitorId}
                onChange={(event) =>
                  updateFilter(() => setMonitorId(event.target.value))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-8 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 sm:min-w-56"
              >
                <option value="all">All Monitors ({monitors.length})</option>
                {monitors.map((monitor) => (
                  <option key={monitor._id} value={monitor._id}>
                    {monitor.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Result Status Segmented Control */}
            <div
              role="group"
              aria-label="Filter by check result"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {STATUS_OPTIONS.map((opt) => {
                const active = status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateFilter(() => setStatus(opt.value))}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Time Range Pills & Reset */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filter by time range"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {TIME_RANGE_OPTIONS.map((opt) => {
                const active = timeRange === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateFilter(() => setTimeRange(opt.value))}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>

            {hasCustomFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <RotateCcw size={13} />
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRefreshKey((c) => c + 1);
            }}
            className="w-fit shrink-0 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Main Table / List Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-semibold text-slate-900">Check Executions</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              {pagination.total.toLocaleString("en-IN")}
            </span>
          </div>

          {loading && checks.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600">
              <RefreshCw size={13} className="animate-spin" />
              Updating...
            </span>
          )}
        </div>

        {/* Initial Skeleton Loading */}
        {loading && checks.length === 0 ? (
          <div className="divide-y divide-slate-100 p-5">
            {[1, 2, 3, 4, 5, 6].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div className="flex items-center gap-3">
                  <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
                  <div className="space-y-2">
                    <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
                    <div className="h-3 w-56 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
                <div className="hidden h-4 w-28 animate-pulse rounded bg-slate-100 sm:block" />
              </div>
            ))}
          </div>
        ) : !loading && !error && checks.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="rounded-full bg-slate-100 p-4 text-slate-400">
              <Activity size={28} />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">
              No check logs found
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-slate-500">
              {hasCustomFilters
                ? "No checks match your selected monitor, status, or time range."
                : "Health check history will appear here once scheduled or manual checks run."}
            </p>
            {hasCustomFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw size={14} />
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card Layout */}
            <div
              className={`divide-y divide-slate-100 md:hidden ${loading ? "opacity-60 transition-opacity" : ""}`}
            >
              {checks.map((check) => (
                <div key={check._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {check.monitorId ? (
                        <Link
                          href={`/monitors/${check.monitorId._id}`}
                          className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-600"
                        >
                          {check.monitorId.name}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-slate-500">
                          Monitor removed
                        </span>
                      )}
                      {check.monitorId?.url && (
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {check.monitorId.url}
                        </p>
                      )}
                    </div>

                    {check.status === "success" ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 size={13} />
                        Success
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                        <XCircle size={13} />
                        Failure
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span
                      className={`rounded-md px-2 py-0.5 font-semibold ${getHttpCodeStyle(check.statusCode)}`}
                    >
                      {check.statusCode ? `HTTP ${check.statusCode}` : "No HTTP"}
                    </span>
                    <span className={getLatencyColor(check.responseTime)}>
                      {check.responseTime !== null
                        ? `${check.responseTime} ms`
                        : "—"}
                    </span>
                    <span className="text-slate-400">
                      {formatDate(check.checkedAt)}
                    </span>
                  </div>

                  {check.errorMessage && (
                    <p className="rounded-lg bg-red-50/70 px-3 py-2 text-xs text-red-700">
                      {check.errorMessage}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div
              className={`hidden overflow-x-auto md:block ${loading ? "opacity-60 transition-opacity" : ""}`}
            >
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Monitor</th>
                    <th className="px-5 py-3.5">HTTP Code</th>
                    <th className="px-5 py-3.5">Response Time</th>
                    <th className="px-5 py-3.5">Checked At</th>
                    <th className="px-5 py-3.5">Error / Details</th>
                    <th className="px-5 py-3.5 text-right">Inspect</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {checks.map((check) => {
                    const relTime = formatRelativeTime(
                      check.checkedAt,
                      referenceMs,
                    );
                    return (
                      <tr
                        key={check._id}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="whitespace-nowrap px-5 py-4">
                          {check.status === "success" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15">
                              <CheckCircle2 size={13} />
                              Success
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-600/15">
                              <XCircle size={13} />
                              Failure
                            </span>
                          )}
                        </td>

                        <td className="max-w-64 px-5 py-4">
                          {check.monitorId ? (
                            <div className="min-w-0">
                              <Link
                                href={`/monitors/${check.monitorId._id}`}
                                className="block truncate font-semibold text-slate-900 transition hover:text-blue-600"
                              >
                                {check.monitorId.name}
                              </Link>
                              <a
                                href={check.monitorId.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-xs text-slate-500 hover:text-blue-600"
                              >
                                <span className="truncate">
                                  {check.monitorId.url}
                                </span>
                                <ExternalLink size={11} className="shrink-0" />
                              </a>
                            </div>
                          ) : (
                            <span className="text-sm text-slate-400">
                              Monitor removed
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${getHttpCodeStyle(check.statusCode)}`}
                          >
                            {check.statusCode ?? "—"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 text-sm ${getLatencyColor(check.responseTime)}`}
                          >
                            <Clock3 size={13} className="text-slate-400" />
                            {check.responseTime !== null
                              ? `${check.responseTime} ms`
                              : "—"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <p className="text-sm text-slate-700">
                            {formatDate(check.checkedAt)}
                          </p>
                          {relTime && (
                            <p className="mt-0.5 text-xs text-slate-400">
                              {relTime}
                            </p>
                          )}
                        </td>

                        <td className="max-w-56 px-5 py-4">
                          {check.errorMessage ? (
                            <span
                              title={check.errorMessage}
                              className="block truncate rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700"
                            >
                              {check.errorMessage}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Healthy response
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedCheck(check)}
                            aria-label="Inspect check details"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye size={13} />
                            Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination Footer */}
        {pagination.totalPages > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-800">
                {(pagination.page - 1) * pagination.limit + 1}–
                {Math.min(
                  pagination.page * pagination.limit,
                  pagination.total,
                )}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-800">
                {pagination.total.toLocaleString("en-IN")}
              </span>{" "}
              checks
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => changePage(page - 1)}
                disabled={page <= 1 || loading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={15} />
                Previous
              </button>

              <span className="min-w-24 text-center text-xs font-semibold text-slate-600">
                Page {page} of {pagination.totalPages}
              </span>

              <button
                type="button"
                onClick={() => changePage(page + 1)}
                disabled={page >= pagination.totalPages || loading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Check Details Modal */}
      {selectedCheck && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedCheck(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="check-detail-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="check-detail-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Check Execution Details
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  ID: {selectedCheck._id}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close check details"
                onClick={() => setSelectedCheck(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">Status</p>
                  <p
                    className={`mt-1 font-semibold capitalize ${
                      selectedCheck.status === "success"
                        ? "text-emerald-700"
                        : "text-red-700"
                    }`}
                  >
                    {selectedCheck.status}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">
                    HTTP Status Code
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {selectedCheck.statusCode ?? "N/A"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">
                    Response Time
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {selectedCheck.responseTime !== null
                      ? `${selectedCheck.responseTime} ms`
                      : "N/A"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">
                    Checked At
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {formatDate(selectedCheck.checkedAt)}
                  </p>
                </div>
              </div>

              {selectedCheck.monitorId && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">Monitor</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {selectedCheck.monitorId.name}
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-500">
                    {selectedCheck.monitorId.url}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-slate-500">
                  Response / Error Message
                </p>
                <div
                  className={`mt-1.5 rounded-xl border p-3.5 text-sm ${
                    selectedCheck.errorMessage
                      ? "border-red-200 bg-red-50 text-red-800"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {selectedCheck.errorMessage ||
                    "Endpoint responded within expected parameters."}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              {selectedCheck.monitorId && (
                <Link
                  href={`/monitors/${selectedCheck.monitorId._id}`}
                  onClick={() => setSelectedCheck(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold !text-white hover:bg-blue-700"
                >
                  Open Monitor
                  <ExternalLink size={14} />
                </Link>
              )}
              <button
                type="button"
                onClick={() => setSelectedCheck(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
