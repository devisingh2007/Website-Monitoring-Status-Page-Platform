"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo } from "react";
import { Activity, Gauge, TrendingDown, TrendingUp } from "lucide-react";
import AnalyticsShell from "@/components/analytics/AnalyticsShell";
import { formatBucketTime } from "@/components/analytics/formatters";
import { formatNumber } from "@/lib/format";
import {
  type AnalyticsInitialState,
  useAnalyticsData,
} from "@/components/analytics/useAnalyticsData";

const LatencyTrendLineChartCanvas = dynamic(
  () => import("@/components/analytics/charts/LatencyTrendLineChartCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="mt-5 h-72 w-full animate-pulse rounded-xl bg-slate-50" />
    ),
  },
);

const LatencyComparisonBarChartCanvas = dynamic(
  () => import("@/components/analytics/charts/LatencyComparisonBarChartCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="mt-5 h-72 w-full animate-pulse rounded-xl bg-slate-50" />
    ),
  },
);

export default function AnalyticsResponseTimeClient(
  props: AnalyticsInitialState,
) {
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
  } = useAnalyticsData(props);

  const summary = data?.summary;

  const monitors = useMemo(
    () =>
      [...(data?.monitors ?? [])].sort((a, b) => {
        const aLat = a.avgResponseTime ?? -1;
        const bLat = b.avgResponseTime ?? -1;
        return bLat - aLat;
      }),
    [data?.monitors],
  );

  const slowMonitorCount = useMemo(
    () =>
      monitors.filter(
        (m) => m.avgResponseTime !== null && m.avgResponseTime > 1000,
      ).length,
    [monitors],
  );

  const trendData = useMemo(
    () =>
      (data?.trend ?? []).map((pt) => ({
        label: formatBucketTime(pt.time, range),
        avgResponseTime: pt.avgResponseTime,
        maxResponseTime: pt.maxResponseTime,
      })),
    [data?.trend, range],
  );

  const comparisonData = useMemo(
    () =>
      monitors
        .filter((m) => m.avgResponseTime !== null)
        .slice(0, 12)
        .map((m) => ({
          name: m.name.length > 18 ? `${m.name.slice(0, 16)}…` : m.name,
          avg: m.avgResponseTime ?? 0,
          max: m.maxResponseTime ?? 0,
        })),
    [monitors],
  );

  const hasTrendData = useMemo(
    () => trendData.some((pt) => pt.avgResponseTime !== null),
    [trendData],
  );

  return (
    <AnalyticsShell
      title="Response Time Analytics"
      description="Compare average, fastest, and peak response latencies across your websites and APIs."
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
          {/* Latency KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Average Latency
                </p>
                <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                  <Gauge size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {summary.avgResponseTime !== null
                  ? `${summary.avgResponseTime} ms`
                  : "N/A"}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Across {formatNumber(summary.successfulChecks)} successful
                checks
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Fastest Recorded
                </p>
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                  <TrendingDown size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-emerald-600">
                {summary.minResponseTime !== null
                  ? `${summary.minResponseTime} ms`
                  : "N/A"}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Lowest check latency
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Peak Latency
                </p>
                <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                  <TrendingUp size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {summary.maxResponseTime !== null
                  ? `${summary.maxResponseTime} ms`
                  : "N/A"}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Slowest successful response
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Slow Monitors (&gt;1s)
                </p>
                <div className="rounded-xl bg-red-50 p-2.5 text-red-600">
                  <Activity size={19} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {slowMonitorCount}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Avg response above 1000 ms
              </p>
            </div>
          </section>

          {/* Average vs Peak Latency Chart */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              Average vs Peak Response Time (ms)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Compare steady latency against occasional spikes over time.
            </p>

            {!hasTrendData ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                No successful response time records found in this range.
              </div>
            ) : (
              <LatencyTrendLineChartCanvas
                chartData={trendData}
                showPeak={true}
                containerClassName="mt-5 h-72 w-full"
              />
            )}
          </section>

          {/* Endpoint Latency Comparison Bar Chart */}
          {comparisonData.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-semibold text-slate-900">
                Endpoint Latency Comparison
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Slowest endpoints sorted first (top 12 monitors).
              </p>

              <LatencyComparisonBarChartCanvas chartData={comparisonData} />
            </section>
          )}

          {/* Latency Breakdown Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">
                Response Time Breakdown by Monitor
              </h2>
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
                      <th className="px-5 py-3.5">Latest</th>
                      <th className="px-5 py-3.5">Average</th>
                      <th className="px-5 py-3.5">Fastest</th>
                      <th className="px-5 py-3.5">Slowest</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monitors.map((m) => (
                      <tr key={m._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/monitors/${m._id}`}
                            prefetch={false}
                            className="font-semibold text-slate-900 hover:text-blue-600"
                          >
                            {m.name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {m.projectName}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {m.lastResponseTime !== null
                            ? `${m.lastResponseTime} ms`
                            : "—"}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {m.avgResponseTime !== null
                            ? `${m.avgResponseTime} ms`
                            : "—"}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-emerald-700">
                          {m.minResponseTime !== null
                            ? `${m.minResponseTime} ms`
                            : "—"}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-amber-700">
                          {m.maxResponseTime !== null
                            ? `${m.maxResponseTime} ms`
                            : "—"}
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
