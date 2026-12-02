"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Gauge,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AnalyticsShell from "@/components/analytics/AnalyticsShell";
import {
  formatBucketTime,
  formatDurationMs,
  getUptimeBadgeStyle,
} from "@/components/analytics/formatters";
import { useAnalyticsData } from "@/components/analytics/useAnalyticsData";

export default function AnalyticsOverviewPage() {
  const {
    data,
    loading,
    error,
    range,
    projectId,
    monitorId,
    changeRange,
    changeProject,
    changeMonitor,
    resetFilters,
    refresh,
  } = useAnalyticsData();

  const summary = data?.summary;
  const monitors = data?.monitors ?? [];

  const chartData = (data?.trend ?? []).map((pt) => ({
    label: formatBucketTime(pt.time, range),
    uptimePercentage: pt.uptimePercentage,
    avgResponseTime: pt.avgResponseTime,
    successfulChecks: pt.successfulChecks,
    failedChecks: pt.failedChecks,
  }));

  const hasLatencyPoints = chartData.some((pt) => pt.avgResponseTime !== null);
  const hasUptimePoints = chartData.some((pt) => pt.uptimePercentage !== null);

  return (
    <AnalyticsShell
      title="Analytics Overview"
      description="Overall uptime performance, response latency trends, and downtime summary."
      data={data}
      loading={loading}
      error={error}
      range={range}
      projectId={projectId}
      monitorId={monitorId}
      onRangeChange={changeRange}
      onProjectChange={changeProject}
      onMonitorChange={changeMonitor}
      onReset={resetFilters}
      onRefresh={refresh}
    >
      {summary && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Overall Uptime</p>
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                  <TrendingUp size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                {summary.uptimePercentage !== null
                  ? `${summary.uptimePercentage}%`
                  : "N/A"}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.successfulChecks.toLocaleString("en-IN")} of{" "}
                {summary.totalChecks.toLocaleString("en-IN")} checks passed
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Avg. Response Time</p>
                <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                  <Gauge size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                {summary.avgResponseTime !== null
                  ? `${summary.avgResponseTime} ms`
                  : "N/A"}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.minResponseTime !== null && summary.maxResponseTime !== null
                  ? `Min ${summary.minResponseTime} ms · Max ${summary.maxResponseTime} ms`
                  : "Waiting for successful checks"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Longest Downtime</p>
                <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                  <Clock3 size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                {formatDurationMs(summary.longestDowntimeMs)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Across {summary.totalIncidents} incident(s) in range
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Monitored Endpoints</p>
                <div className="rounded-xl bg-slate-100 p-2.5 text-slate-700">
                  <ShieldAlert size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                {summary.totalMonitors}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.operationalMonitors} up · {summary.downMonitors} down ·{" "}
                {summary.pausedMonitors} paused
              </p>
            </div>
          </section>

          {/* Dual Charts */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Uptime Trend */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-slate-900">Uptime Trend (%)</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Availability percentage across time buckets
                  </p>
                </div>
                <Link
                  href="/analytics/uptime"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Full Report <ArrowRight size={13} />
                </Link>
              </div>

              {!hasUptimePoints ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                  No uptime check data recorded in this range.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="overviewUptimeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#16a34a" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={24}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        formatter={(value) => [
                          value != null ? `${value}%` : "No checks",
                          "Uptime",
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="uptimePercentage"
                        stroke="#16a34a"
                        strokeWidth={2}
                        fill="url(#overviewUptimeGrad)"
                        connectNulls
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Response Time Trend */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-slate-900">Response Latency Trend</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Average response time in milliseconds
                  </p>
                </div>
                <Link
                  href="/analytics/response-time"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Detailed Latency <ArrowRight size={13} />
                </Link>
              </div>

              {!hasLatencyPoints ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                  No response-time metrics recorded in this range.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={24}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => `${v}ms`}
                      />
                      <Tooltip
                        formatter={(value) => [
                          value != null ? `${value} ms` : "N/A",
                          "Avg Latency",
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="avgResponseTime"
                        stroke="#2563eb"
                        strokeWidth={2.5}
                        dot={false}
                        activeDot={{ r: 5 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </section>

          {/* Quick Links to Specialized Reports */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Link
              href="/analytics/uptime"
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <CheckCircle2 className="text-emerald-600" size={20} />
                <ArrowRight size={16} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </div>
              <h3 className="mt-3 font-semibold text-slate-900">Uptime Reports</h3>
              <p className="mt-1 text-xs text-slate-500">
                Per-monitor SLA percentages aur longest downtime breakdown dekhein.
              </p>
            </Link>

            <Link
              href="/analytics/response-time"
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <Gauge className="text-blue-600" size={20} />
                <ArrowRight size={16} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </div>
              <h3 className="mt-3 font-semibold text-slate-900">Response Time Charts</h3>
              <p className="mt-1 text-xs text-slate-500">
                Average vs peak latency aur endpoint comparison charts dekhein.
              </p>
            </Link>

            <Link
              href="/analytics/availability"
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <Activity className="text-amber-600" size={20} />
                <ArrowRight size={16} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </div>
              <h3 className="mt-3 font-semibold text-slate-900">Availability History</h3>
              <p className="mt-1 text-xs text-slate-500">
                Successful aur failed check counts ka hourly/daily split dekhein.
              </p>
            </Link>
          </section>

          {/* Monitor Summary Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">
                Endpoint Performance Summary
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Showing {monitors.length} monitor(s) for the selected filter
              </p>
            </div>

            {monitors.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No monitors found for the selected project or filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Monitor</th>
                      <th className="px-5 py-3.5">Project</th>
                      <th className="px-5 py-3.5">Uptime</th>
                      <th className="px-5 py-3.5">Avg Latency</th>
                      <th className="px-5 py-3.5">Checks</th>
                      <th className="px-5 py-3.5">Longest Downtime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monitors.map((m) => {
                      const badge = getUptimeBadgeStyle(m.uptimePercentage);
                      return (
                        <tr key={m._id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/monitors/${m._id}`}
                              className="font-semibold text-slate-900 hover:text-blue-600"
                            >
                              {m.name}
                            </Link>
                            <p className="max-w-60 truncate text-xs text-slate-500">
                              {m.url}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">
                            {m.projectName}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                            >
                              {m.uptimePercentage !== null
                                ? `${m.uptimePercentage}%`
                                : "No data"}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 font-medium text-slate-700">
                            {m.avgResponseTime !== null
                              ? `${m.avgResponseTime} ms`
                              : "—"}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">
                            {m.successfulChecks} / {m.totalChecks}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">
                            {formatDurationMs(m.longestDowntimeMs)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AnalyticsShell>
  );
}
