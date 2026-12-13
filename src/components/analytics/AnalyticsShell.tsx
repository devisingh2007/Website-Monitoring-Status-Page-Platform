"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Filter,
  FolderKanban,
  Gauge,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { buildAnalyticsHref } from "@/components/analytics/formatters";
import type { AnalyticsData, AnalyticsRange } from "@/types/analytics";

const ANALYTICS_TABS = [
  { label: "Overview", href: "/analytics", icon: BarChart3 },
  { label: "Uptime Reports", href: "/analytics/uptime", icon: CheckCircle2 },
  { label: "Response Time", href: "/analytics/response-time", icon: Gauge },
  {
    label: "Availability History",
    href: "/analytics/availability",
    icon: Activity,
  },
];

const RANGE_OPTIONS: Array<{ label: string; value: AnalyticsRange }> = [
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
  { label: "30d", value: "30d" },
  { label: "90d", value: "90d" },
];

interface AnalyticsShellProps {
  title: string;
  description: string;
  data: AnalyticsData | null;
  loading: boolean;
  error: string;
  range: AnalyticsRange;
  projectId: string;
  monitorId: string;
  onRangeChange: (range: AnalyticsRange) => void;
  onProjectChange: (projectId: string) => void;
  onMonitorChange: (monitorId: string) => void;
  onReset: () => void;
  onRefresh: () => void;
  children: React.ReactNode;
}

export default function AnalyticsShell({
  title,
  description,
  data,
  loading,
  error,
  range,
  projectId,
  monitorId,
  onRangeChange,
  onProjectChange,
  onMonitorChange,
  onReset,
  onRefresh,
  children,
}: AnalyticsShellProps) {
  const pathname = usePathname();

  const projects = data?.filters.projects ?? [];
  const allMonitors = data?.filters.monitors ?? [];
  const selectableMonitors =
    projectId === "all"
      ? allMonitors
      : allMonitors.filter((m) => m.projectId === projectId);

  const hasCustomFilters =
    range !== "7d" || projectId !== "all" || monitorId !== "all";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Analytics & Reports
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh Report
        </button>
      </header>

      {/* Sub-navigation Tabs */}
      <nav
        aria-label="Analytics sections"
        className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {ANALYTICS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          const tabHref = buildAnalyticsHref(tab.href, {
            range,
            projectId,
            monitorId,
          });
          return (
            <Link
              key={tab.href}
              href={tabHref}
              prefetch={true}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon size={16} />
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Filter Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <FolderKanban
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                aria-label="Filter by project"
                value={projectId}
                onChange={(e) => onProjectChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-8 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 sm:min-w-48"
              >
                <option value="all">All Projects ({projects.length})</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Filter
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                aria-label="Filter by monitor"
                value={monitorId}
                onChange={(e) => onMonitorChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-8 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 sm:min-w-52"
              >
                <option value="all">
                  All Monitors ({selectableMonitors.length})
                </option>
                {selectableMonitors.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Select time range"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onRangeChange(opt.value)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    range === opt.value
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {hasCustomFilters && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <RotateCcw size={13} />
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="w-fit font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {loading && !data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
        </div>
      ) : (
        <div className={loading ? "opacity-65 transition-opacity" : ""}>
          {children}
        </div>
      )}
    </div>
  );
}
