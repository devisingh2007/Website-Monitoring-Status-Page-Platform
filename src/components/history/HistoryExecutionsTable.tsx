"use client";

import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Eye,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { formatDateTimeSeconds, formatNumber } from "@/lib/format";
import type {
  CheckHistoryPayload,
  HistoryCheckEntry,
} from "@/lib/queries/history";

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
  if (code >= 200 && code < 300) {
    return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15";
  }
  if (code >= 300 && code < 400) {
    return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/15";
  }
  if (code >= 400 && code < 500) {
    return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15";
  }
  return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15";
}

function getLatencyColor(ms: number | null): string {
  if (ms === null) return "text-slate-400";
  if (ms < 300) return "text-emerald-700 font-semibold";
  if (ms < 1000) return "text-slate-700 font-medium";
  return "text-amber-700 font-semibold";
}

interface HistoryExecutionsTableProps {
  checks: HistoryCheckEntry[];
  pagination: CheckHistoryPayload["pagination"];
  page: number;
  loading: boolean;
  error: string;
  hasCustomFilters: boolean;
  referenceMs: number | null;
  onSelectCheck: (entry: HistoryCheckEntry) => void;
  onResetFilters: () => void;
  onPageChange: (nextPage: number) => void;
}

export default function HistoryExecutionsTable({
  checks,
  pagination,
  page,
  loading,
  error,
  hasCustomFilters,
  referenceMs,
  onSelectCheck,
  onResetFilters,
  onPageChange,
}: HistoryExecutionsTableProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <h2 className="font-semibold text-slate-900">Check Executions</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            {formatNumber(pagination.total)}
          </span>
        </div>

        {loading && checks.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600">
            <RefreshCw
              size={13}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Updating...
          </span>
        )}
      </div>

      {loading && checks.length === 0 ? (
        <div className="divide-y divide-slate-100 p-5">
          {[1, 2, 3, 4, 5, 6].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100 motion-reduce:animate-none" />
                <div className="space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
                  <div className="h-3 w-56 animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
                </div>
              </div>
              <div className="hidden h-4 w-28 animate-pulse rounded bg-slate-100 motion-reduce:animate-none sm:block" />
            </div>
          ))}
        </div>
      ) : !loading && !error && checks.length === 0 ? (
        <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
          <div className="rounded-full bg-slate-100 p-4 text-slate-400">
            <Activity size={28} aria-hidden="true" />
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
              onClick={onResetFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className={loading ? "opacity-60 transition-opacity" : ""}>
          <div className="hidden bg-slate-50/90 px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid md:grid-cols-[105px_minmax(180px,1.5fr)_90px_115px_155px_minmax(140px,1fr)_85px] md:items-center md:gap-4">
            <span>Status</span>
            <span>Monitor</span>
            <span>HTTP Code</span>
            <span>Response Time</span>
            <span>Checked At</span>
            <span>Error / Details</span>
            <span className="text-right">Inspect</span>
          </div>

          <div className="divide-y divide-slate-100">
            {checks.map((check) => {
              const relTime = formatRelativeTime(check.checkedAt, referenceMs);

              return (
                <article
                  key={check._id}
                  className="grid grid-cols-1 gap-3 p-4 transition hover:bg-slate-50/80 md:grid-cols-[105px_minmax(180px,1.5fr)_90px_115px_155px_minmax(140px,1fr)_85px] md:items-center md:gap-4 md:px-5 md:py-4"
                >
                  <div className="flex items-center justify-between md:block">
                    {check.status === "success" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15">
                        <CheckCircle2 size={13} aria-hidden="true" />
                        Success
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-600/15">
                        <XCircle size={13} aria-hidden="true" />
                        Failure
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectCheck(check)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 md:hidden"
                    >
                      <Eye size={13} aria-hidden="true" />
                      Details
                    </button>
                  </div>

                  <div className="min-w-0">
                    {check.monitorId ? (
                      <>
                        <Link
                          href={`/monitors/${check.monitorId._id}`}
                          prefetch={false}
                          className="block truncate text-sm font-semibold text-slate-900 transition hover:text-blue-600"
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
                          <ExternalLink
                            size={11}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      </>
                    ) : (
                      <span className="text-sm text-slate-400">
                        Monitor removed
                      </span>
                    )}
                  </div>

                  <div>
                    <span
                      className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${getHttpCodeStyle(
                        check.statusCode,
                      )}`}
                    >
                      {check.statusCode ?? "—"}
                    </span>
                  </div>

                  <div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-sm ${getLatencyColor(
                        check.responseTime,
                      )}`}
                    >
                      <Clock3
                        size={13}
                        className="text-slate-400"
                        aria-hidden="true"
                      />
                      {check.responseTime !== null
                        ? `${check.responseTime} ms`
                        : "—"}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm text-slate-700">
                      {formatDateTimeSeconds(check.checkedAt)}
                    </p>
                    {relTime && (
                      <p className="mt-0.5 text-xs text-slate-400">{relTime}</p>
                    )}
                  </div>

                  <div className="min-w-0">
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
                  </div>

                  <div className="hidden text-right md:block">
                    <button
                      type="button"
                      onClick={() => onSelectCheck(check)}
                      aria-label="Inspect check details"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Eye size={13} aria-hidden="true" />
                      Details
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {pagination.totalPages > 0 && (
        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">
            Showing{" "}
            <span className="font-semibold text-slate-800">
              {(pagination.page - 1) * pagination.limit + 1}–
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-slate-800">
              {formatNumber(pagination.total)}
            </span>{" "}
            checks
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1 || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={15} aria-hidden="true" />
              Previous
            </button>

            <span className="min-w-24 text-center text-xs font-semibold text-slate-600">
              Page {page} of {pagination.totalPages}
            </span>

            <button
              type="button"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= pagination.totalPages || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
