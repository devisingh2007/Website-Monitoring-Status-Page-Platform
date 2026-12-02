"use client";

import Link from "next/link";
import { Activity, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AnalyticsShell from "@/components/analytics/AnalyticsShell";
import { formatBucketTime } from "@/components/analytics/formatters";
import { useAnalyticsData } from "@/components/analytics/useAnalyticsData";

export default function AvailabilityHistoryPage() {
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
  const monitors = [...(data?.monitors ?? [])].sort(
    (a, b) => b.failedChecks - a.failedChecks,
  );

  const stackedTrend = (data?.trend ?? []).map((pt) => ({
    label: formatBucketTime(pt.time, range),
    successfulChecks: pt.successfulChecks,
    failedChecks: pt.failedChecks,
  }));

  const pieData = [
    { name: "Successful", value: summary?.successfulChecks ?? 0, color: "#16a34a" },
    { name: "Failed", value: summary?.failedChecks ?? 0, color: "#ef4444" },
  ];

  return (
    <AnalyticsShell
      title="Availability History"
      description="Successful vs failed check volume, failure distribution, and check logs breakdown."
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
          {/* Summary Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Total Checks Executed</p>
                <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                  <Activity size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {summary.totalChecks.toLocaleString("en-IN")}
              </p>
              <Link
                href="/history"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                Open Raw Check Logs <ArrowRight size={12} />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Successful Checks</p>
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                  <CheckCircle2 size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-emerald-600">
                {summary.successfulChecks.toLocaleString("en-IN")}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.uptimePercentage !== null
                  ? `${summary.uptimePercentage}% success ratio`
                  : "No checks recorded"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Failed Checks</p>
                <div className="rounded-xl bg-red-50 p-2.5 text-red-600">
                  <XCircle size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-red-600">
                {summary.failedChecks.toLocaleString("en-IN")}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.downtimePercentage !== null
                  ? `${summary.downtimePercentage}% failure ratio`
                  : "No failures recorded"}
              </p>
            </div>
          </section>

          {/* Stacked Bar Chart + Donut Distribution */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="font-semibold text-slate-900">
                Check Results Over Time
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Successful vs failed check counts per interval bucket
              </p>

              {summary.totalChecks === 0 ? (
                <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                  No check executions recorded in this time range.
                </div>
              ) : (
                <div className="mt-5 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stackedTrend} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={24}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip formatter={(value, name) => [`${value ?? 0} checks`, name]} />
                      <Legend />
                      <Bar
                        dataKey="successfulChecks"
                        name="Successful"
                        stackId="checks"
                        fill="#16a34a"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="failedChecks"
                        name="Failed"
                        stackId="checks"
                        fill="#ef4444"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-semibold text-slate-900">Pass / Fail Split</h2>
              <p className="mt-1 text-xs text-slate-500">
                Overall distribution in selected period
              </p>

              {summary.totalChecks === 0 ? (
                <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                  No check data available.
                </div>
              ) : (
                <div className="relative mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={65}
                        outerRadius={92}
                        paddingAngle={summary.failedChecks > 0 ? 4 : 0}
                        stroke="none"
                      >
                        {pieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value, name) => [`${value ?? 0} checks`, name]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-slate-900">
                      {summary.uptimePercentage ?? 0}%
                    </span>
                    <span className="text-xs text-slate-500">Passed</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Per-Monitor Availability Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">
                Availability Counts by Endpoint
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sorted by highest failed checks first
              </p>
            </div>

            {monitors.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No monitors found for the selected filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Monitor</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Total Checks</th>
                      <th className="px-5 py-3.5">Successful</th>
                      <th className="px-5 py-3.5">Failed</th>
                      <th className="px-5 py-3.5">Success Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monitors.map((m) => (
                      <tr key={m._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/monitors/${m._id}`}
                            className="font-semibold text-slate-900 hover:text-blue-600"
                          >
                            {m.name}
                          </Link>
                          <p className="text-xs text-slate-500">{m.projectName}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              m.status === "operational"
                                ? "bg-emerald-50 text-emerald-700"
                                : m.status === "down"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-800">
                          {m.totalChecks}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-emerald-700">
                          {m.successfulChecks}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-red-600">
                          {m.failedChecks}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {m.uptimePercentage !== null
                            ? `${m.uptimePercentage}%`
                            : "N/A"}
                        </td>
                      </tr>
                    ))}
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
