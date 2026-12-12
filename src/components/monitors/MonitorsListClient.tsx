"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Clock,
  ExternalLink,
  Globe,
  Monitor,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import type {
  MonitorsListPagination,
  SerializedMonitorItem,
  SerializedMonitorProject,
} from "@/lib/queries/monitors";

type MonitorStatus = "operational" | "down" | "paused";
type MonitorType = "website" | "api";
type StatusFilter = "all" | MonitorStatus;
type TypeFilter = "all" | MonitorType;

interface MonitorsApiResponse {
  success: boolean;
  message?: string;
  count?: number;
  pagination?: MonitorsListPagination;
  data: SerializedMonitorItem[];
}

const MONITOR_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function getProjectName(projectId: SerializedMonitorProject | string) {
  return typeof projectId === "object"
    ? projectId?.name ?? "Unknown Project"
    : "Project not populated";
}

function getStatusStyle(status: MonitorStatus) {
  switch (status) {
    case "operational":
      return "bg-emerald-50 text-emerald-700";

    case "down":
      return "bg-red-50 text-red-700";

    case "paused":
      return "bg-amber-50 text-amber-700";
  }
}

interface MonitorsListClientProps {
  initialMonitors: SerializedMonitorItem[];
  initialPagination?: MonitorsListPagination;
  initialSearch?: string;
  initialStatus?: string;
  initialType?: string;
  hideHeader?: boolean;
}

export default function MonitorsListClient({
  initialMonitors,
  initialPagination,
  initialSearch = "",
  initialStatus = "all",
  initialType = "all",
  hideHeader = false,
}: MonitorsListClientProps) {
  const [monitors, setMonitors] =
    useState<SerializedMonitorItem[]>(initialMonitors);
  const [pagination, setPagination] = useState<MonitorsListPagination>(
    initialPagination ?? {
      page: 1,
      limit: 12,
      total: initialMonitors.length,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialStatus === "operational" ||
      initialStatus === "down" ||
      initialStatus === "paused"
      ? initialStatus
      : "all",
  );
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(
    initialType === "website" || initialType === "api" ? initialType : "all",
  );

  async function fetchMonitorsPage(
    targetPage = pagination.page,
    nextSearch = search,
    nextStatus = statusFilter,
    nextType = typeFilter,
  ) {
    try {
      setRefreshing(true);
      setError("");

      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", String(pagination.limit));
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      if (nextStatus !== "all") params.set("status", nextStatus);
      if (nextType !== "all") params.set("type", nextType);

      const response = await fetch(`/api/monitors?${params.toString()}`, {
        cache: "no-store",
      });

      const result: MonitorsApiResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to fetch monitors");
      }

      setMonitors(Array.isArray(result.data) ? result.data : []);
      if (result.pagination) {
        setPagination(result.pagination);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRefresh() {
    await fetchMonitorsPage(pagination.page, search, statusFilter, typeFilter);
  }

  const filteredMonitors = useMemo(() => {
    const query = search.trim().toLowerCase();

    return monitors.filter((monitor) => {
      const projectName =
        typeof monitor.projectId === "object"
          ? monitor.projectId?.name ?? ""
          : "";

      const matchesSearch =
        !query ||
        monitor.name.toLowerCase().includes(query) ||
        monitor.url.toLowerCase().includes(query) ||
        projectName.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" || monitor.status === statusFilter;

      const matchesType =
        typeFilter === "all" || monitor.type === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [monitors, search, statusFilter, typeFilter]);

  const stats = useMemo(() => {
    let operational = 0;
    let down = 0;
    let paused = 0;

    for (const monitor of monitors) {
      if (monitor.status === "operational") operational += 1;
      else if (monitor.status === "down") down += 1;
      else if (monitor.status === "paused") paused += 1;
    }

    return {
      total: monitors.length,
      operational,
      down,
      paused,
    };
  }, [monitors]);

  const statCards = [
    {
      label: "Total Monitors",
      value: stats.total,
      icon: Monitor,
      color: "text-blue-600",
      background: "bg-blue-50",
    },
    {
      label: "Operational",
      value: stats.operational,
      icon: Activity,
      color: "text-emerald-600",
      background: "bg-emerald-50",
    },
    {
      label: "Down",
      value: stats.down,
      icon: AlertTriangle,
      color: "text-red-600",
      background: "bg-red-50",
    },
    {
      label: "Paused",
      value: stats.paused,
      icon: PauseCircle,
      color: "text-amber-600",
      background: "bg-amber-50",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Header */}
      {!hideHeader ? (
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Monitor Management
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage and monitor all your websites and APIs.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <Link
              href="/monitors/new"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-blue-700"
            >
              <Plus size={17} />
              Create Monitor
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      )}

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {card.label}
                </p>

                <div
                  className={`rounded-lg p-2 ${card.background} ${card.color}`}
                >
                  <Icon size={20} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-bold text-slate-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* Filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              aria-label="Search monitors"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search monitor, URL or project..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <select
            aria-label="Filter monitors by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="all">All statuses</option>
            <option value="operational">Operational</option>
            <option value="down">Down</option>
            <option value="paused">Paused</option>
          </select>

          <select
            aria-label="Filter monitors by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="all">All types</option>
            <option value="website">Website</option>
            <option value="api">API</option>
          </select>
        </div>
      </section>

      {/* Error */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Monitor Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">All Monitors</h2>

            <p className="mt-1 text-xs text-slate-500">
              Showing {filteredMonitors.length} of {monitors.length} monitors
            </p>
          </div>
        </div>

        {filteredMonitors.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="rounded-full bg-blue-50 p-4 text-blue-600">
              <Monitor size={28} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              {monitors.length === 0
                ? "No monitors found"
                : "No matching monitors"}
            </h3>

            <p className="mt-2 max-w-sm text-sm text-slate-500">
              {monitors.length === 0
                ? "Create your first monitor to start tracking your websites and APIs."
                : "Try changing your search or filter criteria."}
            </p>

            {monitors.length === 0 && (
              <Link
                href="/monitors/new"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-blue-700"
              >
                <Plus size={16} />
                Create Monitor
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-4">Monitor</th>
                  <th className="px-5 py-4">Project</th>
                  <th className="px-5 py-4">Type</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Interval</th>
                  <th className="px-5 py-4">Response Time</th>
                  <th className="px-5 py-4">Last Checked</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredMonitors.map((monitor) => (
                  <tr
                    key={monitor._id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                          <Globe size={18} />
                        </div>

                        <div className="min-w-0">
                          <Link
                            href={`/monitors/${monitor._id}`}
                            prefetch={false}
                            className="font-semibold text-slate-900 hover:text-blue-600"
                          >
                            {monitor.name}
                          </Link>

                          <a
                            href={monitor.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 flex max-w-64 items-center gap-1 truncate text-xs text-slate-500 hover:text-blue-600"
                          >
                            <span className="truncate">{monitor.url}</span>
                            <ExternalLink size={12} className="shrink-0" />
                          </a>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {getProjectName(monitor.projectId)}
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-600">
                        {monitor.type}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(
                          monitor.status,
                        )}`}
                      >
                        {monitor.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <Clock size={14} />
                        {monitor.interval / 60} min
                      </span>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {monitor.lastResponseTime !== null
                        ? `${monitor.lastResponseTime} ms`
                        : "N/A"}
                    </td>

                    <td className="px-5 py-4 text-slate-500">
                      {monitor.lastCheckedAt
                        ? MONITOR_DATE_FORMATTER.format(
                            new Date(monitor.lastCheckedAt),
                          )
                        : "Not checked yet"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-600 shadow-sm">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchMonitorsPage(pagination.page - 1)}
              disabled={refreshing || !pagination.hasPrevPage}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => void fetchMonitorsPage(pagination.page + 1)}
              disabled={refreshing || !pagination.hasNextPage}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
