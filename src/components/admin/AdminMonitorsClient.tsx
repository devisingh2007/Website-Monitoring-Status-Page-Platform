"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  RefreshCw,
} from "lucide-react";
import AdminSearchBar from "@/components/admin/AdminSearchBar";
import { formatDateTime } from "@/lib/format";
import type { AdminMonitorRow } from "@/lib/queries/admin";

type MonitorStatusFilter = "all" | "operational" | "down" | "paused";

function formatCheckedAt(value: string | null): string {
  if (!value) {
    return "Never";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }

  return formatDateTime(parsed);
}

function statusBadgeClass(status: AdminMonitorRow["status"]): string {
  switch (status) {
    case "operational":
      return "bg-emerald-100 text-emerald-800";
    case "down":
      return "bg-red-100 text-red-800";
    case "paused":
    default:
      return "bg-amber-100 text-amber-800";
  }
}

interface AdminMonitorsClientProps {
  initialMonitors: AdminMonitorRow[];
  initialTotal: number;
  initialTotalPages: number;
  initialPage?: number;
  initialSearch?: string;
  initialStatus?: MonitorStatusFilter;
}

/**
 * Interactive client table for inspecting and controlling global monitors in the Admin portal.
 */
export default function AdminMonitorsClient({
  initialMonitors,
  initialTotal,
  initialTotalPages,
  initialPage = 1,
  initialSearch = "",
  initialStatus = "all",
}: AdminMonitorsClientProps) {
  const [monitors, setMonitors] = useState<AdminMonitorRow[]>(initialMonitors);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(Math.max(1, initialTotalPages));
  const [page, setPage] = useState(initialPage);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] =
    useState<MonitorStatusFilter>(initialStatus);
  const [loading, setLoading] = useState(false);
  const [requestKey, setRequestKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (requestKey === 0) {
      return;
    }

    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
    });

    if (appliedSearch) {
      params.set("search", appliedSearch);
    }
    if (statusFilter !== "all") {
      params.set("status", statusFilter);
    }

    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams();
      if (page > 1) urlParams.set("page", String(page));
      if (appliedSearch) urlParams.set("search", appliedSearch);
      if (statusFilter !== "all") urlParams.set("status", statusFilter);
      window.history.replaceState(
        null,
        "",
        urlParams.toString()
          ? `/admin/monitors?${urlParams.toString()}`
          : "/admin/monitors",
      );
    }

    fetch(`/api/admin/monitors?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        const result = (await response.json()) as {
          success: boolean;
          message?: string;
          data?: AdminMonitorRow[];
          pagination?: { total: number; totalPages: number };
        };

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load monitors.");
        }

        if (active) {
          setMonitors(result.data ?? []);
          setTotal(result.pagination?.total ?? 0);
          setTotalPages(Math.max(1, result.pagination?.totalPages ?? 1));
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load monitors.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [appliedSearch, statusFilter, page, requestKey]);

  function triggerReload() {
    setLoading(true);
    setRequestKey((current) => current + 1);
  }

  function handleSearchSubmit(trimmedQuery: string) {
    setAppliedSearch(trimmedQuery);
    setPage(1);
    triggerReload();
  }

  function handleStatusChange(nextStatus: MonitorStatusFilter) {
    setStatusFilter(nextStatus);
    setPage(1);
    triggerReload();
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) {
      return;
    }
    setPage(nextPage);
    triggerReload();
  }

  async function handleCheckNow(monitor: AdminMonitorRow) {
    setError("");
    setNotice("");
    setBusyId(monitor.id);

    try {
      const response = await fetch(`/api/monitors/${monitor.id}/check`, {
        method: "POST",
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to execute monitor check.");
      }

      setNotice(`Manual check completed for ${monitor.name}.`);
      triggerReload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to execute monitor check.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleEnabled(monitor: AdminMonitorRow) {
    setError("");
    setNotice("");
    setBusyId(monitor.id);

    try {
      const nextEnabled = !monitor.enabled;
      const response = await fetch(`/api/monitors/${monitor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update monitor state.");
      }

      setNotice(
        `${monitor.name} ${nextEnabled ? "resumed" : "paused"} successfully.`,
      );
      triggerReload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update monitor state.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Global Monitors
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect monitor health across all workspaces, trigger checks, or
            pause endpoints ({total} total).
          </p>
        </div>

        <button
          type="button"
          onClick={triggerReload}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <AdminSearchBar
          placeholder="Search monitors by name or URL..."
          onSearchSubmit={handleSearchSubmit}
        />

        <select
          aria-label="Filter monitors by status"
          value={statusFilter}
          onChange={(e) =>
            handleStatusChange(e.target.value as MonitorStatusFilter)
          }
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
        >
          <option value="all">All statuses</option>
          <option value="operational">Operational</option>
          <option value="down">Down</option>
          <option value="paused">Paused</option>
        </select>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Monitor</th>
                <th className="px-4 py-3">Project / Owner</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">Last Check</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monitors.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    {loading
                      ? "Loading monitors..."
                      : "No monitors match your current filter."}
                  </td>
                </tr>
              ) : (
                monitors.map((monitor) => {
                  const isBusy = busyId === monitor.id;
                  return (
                    <tr key={monitor.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-900">
                          {monitor.name}
                        </div>
                        <a
                          href={monitor.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-flex max-w-xs items-center gap-1 truncate text-xs text-slate-500 hover:text-blue-600"
                        >
                          <span className="truncate">{monitor.url}</span>
                          <ExternalLink size={12} className="shrink-0" />
                        </a>
                        <div className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">
                          {monitor.type} · Every{" "}
                          {Math.max(1, Math.round(monitor.interval / 60))}m
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="font-medium text-slate-800">
                          {monitor.project?.name || "Unknown Project"}
                        </div>
                        <div className="text-xs text-slate-500">
                          {monitor.owner
                            ? `${monitor.owner.name} (${monitor.owner.email})`
                            : "Unassigned owner"}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusBadgeClass(
                            monitor.status,
                          )}`}
                        >
                          {monitor.status}
                        </span>
                        {monitor.failureCount > 0 && (
                          <div className="mt-1 text-xs text-red-600">
                            {monitor.failureCount} consecutive{" "}
                            {monitor.failureCount === 1
                              ? "failure"
                              : "failures"}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top text-slate-700">
                        {monitor.lastResponseTime !== null
                          ? `${monitor.lastResponseTime} ms`
                          : "—"}
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                        {formatCheckedAt(monitor.lastCheckedAt)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy || !monitor.enabled}
                            title={
                              monitor.enabled
                                ? "Trigger check now"
                                : "Resume monitor to run check"
                            }
                            onClick={() => handleCheckNow(monitor)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Activity size={13} />
                            Check Now
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleEnabled(monitor)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60 ${
                              monitor.enabled
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            }`}
                          >
                            {monitor.enabled ? (
                              <>
                                <Pause size={13} />
                                Pause
                              </>
                            ) : (
                              <>
                                <Play size={13} />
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} · {total} monitors
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => handlePageChange(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => handlePageChange(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
