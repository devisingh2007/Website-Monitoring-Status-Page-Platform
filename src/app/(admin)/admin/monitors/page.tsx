"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Monitor,
  PauseCircle,
  Play,
  PlayCircle,
  RefreshCw,
  Search,
} from "lucide-react";

interface AdminMonitorRow {
  id: string;
  name: string;
  url: string;
  type: "website" | "api";
  status: "operational" | "down" | "paused";
  enabled: boolean;
  interval: number;
  failureCount: number;
  lastCheckedAt: string | null;
  lastResponseTime: number | null;
  project: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
  } | null;
  owner: {
    id: string;
    name: string;
    email: string;
    role: "admin" | "client";
  } | null;
}

interface AdminMonitorsApiResponse {
  success: boolean;
  message?: string;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  data?: AdminMonitorRow[];
}

interface ActionResponse {
  success: boolean;
  message?: string;
}

const statusBadges: Record<
  AdminMonitorRow["status"],
  { label: string; classes: string }
> = {
  operational: {
    label: "Operational",
    classes: "bg-emerald-50 text-emerald-700",
  },
  down: {
    label: "Down",
    classes: "bg-red-50 text-red-700",
  },
  paused: {
    label: "Paused",
    classes: "bg-slate-100 text-slate-600",
  },
};

function formatLastChecked(value: string | null) {
  if (!value) return "Never";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminMonitorsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 size={18} className="animate-spin" />
          Loading monitors...
        </div>
      }
    >
      <AdminMonitorsContent />
    </Suspense>
  );
}

function AdminMonitorsContent() {
  const searchParams = useSearchParams();

  const [monitors, setMonitors] = useState<AdminMonitorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "operational" | "down" | "paused"
  >(() => {
    const param = searchParams.get("status");
    if (param === "operational" || param === "down" || param === "paused") {
      return param;
    }
    return "all";
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const [busyMonitorId, setBusyMonitorId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
      status: statusFilter,
    });
    if (appliedSearch) {
      params.set("search", appliedSearch);
    }

    fetch(`/api/admin/monitors?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const result = (await res.json()) as AdminMonitorsApiResponse;
        if (!res.ok || !result.success || !result.data || !result.pagination) {
          throw new Error(result.message || "Failed to load monitors.");
        }
        return result;
      })
      .then((result) => {
        if (isCurrent && result.data && result.pagination) {
          setMonitors(result.data);
          setTotal(result.pagination.total);
          setTotalPages(Math.max(1, result.pagination.totalPages));
          setError("");
        }
      })
      .catch((err) => {
        if (isCurrent && err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [page, statusFilter, appliedSearch, refreshKey]);

  function reloadMonitors() {
    setLoading(true);
    setRefreshKey((prev) => prev + 1);
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  async function handleCheckNow(monitor: AdminMonitorRow) {
    setError("");
    setNotice("");

    try {
      setBusyMonitorId(monitor.id);
      const response = await fetch(`/api/monitors/${monitor.id}/check`, {
        method: "POST",
      });
      const result = (await response.json()) as ActionResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to run check.");
      }

      setNotice(`Health check completed for "${monitor.name}".`);
      reloadMonitors();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run health check.",
      );
    } finally {
      setBusyMonitorId(null);
    }
  }

  async function handleToggleEnabled(monitor: AdminMonitorRow) {
    setError("");
    setNotice("");

    try {
      setBusyMonitorId(monitor.id);
      const nextEnabled = !monitor.enabled;
      const response = await fetch(`/api/monitors/${monitor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const result = (await response.json()) as ActionResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update monitor.");
      }

      setNotice(
        `Monitor "${monitor.name}" ${nextEnabled ? "resumed" : "paused"}.`,
      );
      reloadMonitors();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update monitor.",
      );
    } finally {
      setBusyMonitorId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">All Monitors</h2>
          <p className="mt-1 text-sm text-slate-500">
            Inspect client endpoints across the platform, run manual checks, or
            pause monitors.
          </p>
        </div>

        <button
          type="button"
          onClick={reloadMonitors}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <form
          onSubmit={handleSearchSubmit}
          className="flex min-w-60 flex-1 items-center gap-2"
        >
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by monitor name or URL..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Search
          </button>
        </form>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setLoading(true);
            setPage(1);
            setStatusFilter(
              e.target.value as "all" | "operational" | "down" | "paused",
            );
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="all">All Status</option>
          <option value="operational">Operational</option>
          <option value="down">Down</option>
          <option value="paused">Paused</option>
        </select>
      </div>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Monitors Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Monitor</th>
                <th className="px-4 py-3.5">Project &amp; Owner</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Telemetry</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && monitors.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={18} className="animate-spin" />
                      Loading monitors...
                    </span>
                  </td>
                </tr>
              ) : monitors.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    No monitors matched your filters.
                  </td>
                </tr>
              ) : (
                monitors.map((monitor) => {
                  const badge = statusBadges[monitor.status];
                  const isBusy = busyMonitorId === monitor.id;

                  return (
                    <tr key={monitor.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 rounded-lg bg-slate-100 p-1.5 text-slate-600">
                            <Monitor size={15} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-900">
                                {monitor.name}
                              </p>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                                {monitor.type}
                              </span>
                            </div>
                            <a
                              href={monitor.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 inline-flex max-w-xs items-center gap-1 truncate text-xs text-blue-600 hover:underline"
                            >
                              <span className="truncate">{monitor.url}</span>
                              <ExternalLink size={11} className="shrink-0" />
                            </a>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-medium text-slate-800">
                          {monitor.project?.name ?? "Unassigned Project"}
                        </p>
                        <p className="text-slate-500">
                          {monitor.owner
                            ? `${monitor.owner.name} (${monitor.owner.email})`
                            : "No owner assigned"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        <p className="mt-1 text-[11px] text-slate-400">
                          Every {Math.round(monitor.interval / 60)}m · Failures:{" "}
                          {monitor.failureCount}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <p>
                          Latency:{" "}
                          <span className="font-medium text-slate-900">
                            {monitor.lastResponseTime !== null
                              ? `${monitor.lastResponseTime} ms`
                              : "—"}
                          </span>
                        </p>
                        <p className="text-slate-400">
                          Checked: {formatLastChecked(monitor.lastCheckedAt)}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy || !monitor.enabled}
                            onClick={() => void handleCheckNow(monitor)}
                            title={
                              monitor.enabled
                                ? "Trigger check now"
                                : "Resume monitor to run check"
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Play size={13} />
                            )}
                            Check
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleEnabled(monitor)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                              monitor.enabled
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            {monitor.enabled ? (
                              <>
                                <PauseCircle size={13} />
                                Pause
                              </>
                            ) : (
                              <>
                                <PlayCircle size={13} />
                                Resume
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>
            Total {total} monitor(s) · Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => p + 1);
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
