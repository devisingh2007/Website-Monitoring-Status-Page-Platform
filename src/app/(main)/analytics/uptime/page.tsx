"use client";

import Link from "next/link";
import { CheckCircle2, Clock3, ShieldAlert, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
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

export default function UptimeReportsPage() {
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
  const monitors = [...(data?.monitors ?? [])].sort((a, b) => {
    const aVal = a.uptimePercentage ?? -1;
    const bVal = b.uptimePercentage ?? -1;
    return aVal - bVal;
  });

  const chartData = (data?.trend ?? []).map((pt) => ({
    label: formatBucketTime(pt.time, range),
    uptimePercentage: pt.uptimePercentage,
  }));

  const hasChartData = chartData.some((p) => p.uptimePercentage !== null);

  return (
    <AnalyticsShell
      title="Uptime Reports"
      description="Detailed availability percentages, SLA health badges, and longest recorded downtime."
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
          {/* Uptime KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Global Uptime</p>
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                  <CheckCircle2 size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {summary.uptimePercentage !== null
                  ? `${summary.uptimePercentage}%`
                  : "N/A"}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Downtime:{" "}
                {summary.downtimePercentage !== null
                  ? `${summary.downtimePercentage}%`
                  : "N/A"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">99.9%+ SLA Monitors</p>
                <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                  <TrendingUp size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {
                  monitors.filter(
                    (m) => m.uptimePercentage !== null && m.uptimePercentage >= 99.9,
                  ).length
                }
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Out of {monitors.length} total monitors
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Longest Downtime</p>
                <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                  <Clock3 size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {formatDurationMs(summary.longestDowntimeMs)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Longest single incident duration
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Active Incidents</p>
                <div className="rounded-xl bg-red-50 p-2.5 text-red-600">
                  <ShieldAlert size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {summary.activeIncidents}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.totalIncidents} total incidents in period
              </p>
            </div>
          </section>

          {/* Uptime Percentage Chart */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              Uptime Percentage Timeline
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Track reliability over time and identify dips in availability.
            </p>

            {!hasChartData ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                No check history available for this period.
              </div>
            ) : (
              <div className="mt-5 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="uptimeReportGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16a34a" stopOpacity={0.35} />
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
                      strokeWidth={2.5}
                      fill="url(#uptimeReportGrad)"
                      connectNulls
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Per-Monitor Uptime Report Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">
                Per-Monitor Uptime Breakdown
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sorted with lowest-uptime endpoints first for quick triage
              </p>
            </div>

            {monitors.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No monitors found for the selected filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Monitor</th>
                      <th className="px-5 py-3.5">SLA Rating</th>
                      <th className="px-5 py-3.5">Uptime %</th>
                      <th className="px-5 py-3.5">Passed / Failed</th>
                      <th className="px-5 py-3.5">Longest Downtime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monitors.map((m) => {
                      const badge = getUptimeBadgeStyle(m.uptimePercentage);
                      const pct = m.uptimePercentage ?? 0;

                      return (
                        <tr key={m._id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <Link
                              href={`/monitors/${m._id}`}
                              className="font-semibold text-slate-900 hover:text-blue-600"
                            >
                              {m.name}
                            </Link>
                            <p className="text-xs text-slate-500">{m.projectName}</p>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="min-w-48 px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${
                                    pct >= 99
                                      ? "bg-emerald-500"
                                      : pct >= 95
                                        ? "bg-amber-500"
                                        : "bg-red-500"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="w-16 text-right font-semibold text-slate-800">
                                {m.uptimePercentage !== null
                                  ? `${m.uptimePercentage}%`
                                  : "N/A"}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            <span className="font-medium text-emerald-700">
                              {m.successfulChecks}
                            </span>{" "}
                            /{" "}
                            <span className="font-medium text-red-600">
                              {m.failedChecks}
                            </span>
                          </td>
                          <td className="px-5 py-4 font-medium text-slate-700">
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
