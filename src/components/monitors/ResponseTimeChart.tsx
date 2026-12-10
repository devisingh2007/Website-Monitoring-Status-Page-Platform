"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  Clock,
  Loader2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  MonitorAnalyticsPayload,
  MonitorAnalyticsRange,
} from "@/lib/monitor-analytics-types";

const ResponseTimeLineChartCanvas = dynamic(
  () => import("./ResponseTimeLineChartCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[300px] w-full animate-pulse rounded-xl bg-slate-100" />
    ),
  },
);

const RESPONSE_TIME_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

interface MonitorAnalyticsApiResponse {
  success: boolean;
  message?: string;
  data?: MonitorAnalyticsPayload;
}

interface ResponseTimeChartProps {
  monitorId: string;
  initialAnalytics?: MonitorAnalyticsPayload;
  refreshTrigger?: number;
}

export default function ResponseTimeChart({
  monitorId,
  initialAnalytics,
  refreshTrigger = 0,
}: ResponseTimeChartProps) {
  const [analyticsData, setAnalyticsData] =
    useState<MonitorAnalyticsPayload | null>(() => initialAnalytics ?? null);
  const [timeRange, setTimeRange] = useState<MonitorAnalyticsRange>(
    () => initialAnalytics?.range ?? "24h",
  );
  const [loading, setLoading] = useState(() => !initialAnalytics);
  const [error, setError] = useState("");
  const [requestKey, setRequestKey] = useState(() => (initialAnalytics ? 0 : 1));
  const effectiveRequestKey = requestKey + refreshTrigger;

  useEffect(() => {
    if (effectiveRequestKey === 0) {
      return;
    }

    const controller = new AbortController();

    async function loadResponseAnalytics() {
      try {
        const response = await fetch(
          `/api/monitors/${encodeURIComponent(monitorId)}/analytics?range=${timeRange}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const result = (await response.json()) as MonitorAnalyticsApiResponse;

        if (!response.ok || !result.success || !result.data) {
          throw new Error(
            result.message || "Failed to fetch response time analytics.",
          );
        }

        setAnalyticsData(result.data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setError(
          err instanceof Error ? err.message : "Something went wrong.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadResponseAnalytics();

    return () => controller.abort();
  }, [effectiveRequestKey, monitorId, timeRange]);

  const handleRangeChange = (nextRange: MonitorAnalyticsRange) => {
    if (nextRange === timeRange) {
      return;
    }

    setTimeRange(nextRange);
    setLoading(true);
    setError("");
    setRequestKey((prev) => prev + 1);
  };

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRequestKey((prev) => prev + 1);
  };

  const chartData = useMemo(() => {
    if (!analyticsData) {
      return [];
    }

    return analyticsData.responseTime.series.map((point) => ({
      time: RESPONSE_TIME_DATE_FORMATTER.format(new Date(point.checkedAt)),
      responseTime: point.responseTime,
    }));
  }, [analyticsData]);

  const stats = analyticsData?.responseTime ?? {
    count: 0,
    average: null,
    minimum: null,
    maximum: null,
    series: [],
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity size={20} className="text-blue-600" />

            <h2 className="text-lg font-bold text-slate-900">
              Response Time Analytics
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Monitor your endpoint response performance over time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Time Filters */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-4">
        {([
          { label: "Last 24 Hours", value: "24h" },
          { label: "Last 7 Days", value: "7d" },
          { label: "Last 30 Days", value: "30d" },
        ] as const).map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => handleRangeChange(option.value)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              timeRange === option.value
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="m-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin text-blue-600" />
          Loading analytics...
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Analytics Cards */}
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-slate-500">
                <Activity size={17} />
                <span className="text-sm">Average Response</span>
              </div>

              <p className="mt-3 text-2xl font-bold text-slate-900">
                {stats.average !== null ? `${stats.average} ms` : "—"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-slate-500">
                <TrendingDown size={17} />
                <span className="text-sm">Fastest Response</span>
              </div>

              <p className="mt-3 text-2xl font-bold text-emerald-600">
                {stats.minimum !== null ? `${stats.minimum} ms` : "—"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-slate-500">
                <TrendingUp size={17} />
                <span className="text-sm">Slowest Response</span>
              </div>

              <p className="mt-3 text-2xl font-bold text-slate-900">
                {stats.maximum !== null ? `${stats.maximum} ms` : "—"}
              </p>
            </div>
          </div>

          {/* Chart */}
          {chartData.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-5 pb-6 text-center">
              <Clock size={32} className="mb-3 text-slate-300" />

              <h3 className="font-semibold text-slate-800">
                No response data available
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Successful checks for this time period will appear here.
              </p>
            </div>
          ) : (
            <div className="px-3 pb-6 sm:px-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">
                  Response Time (ms)
                </h3>

                <span className="text-xs text-slate-400">
                  {stats.count} successful checks
                </span>
              </div>

              <ResponseTimeLineChartCanvas
                chartData={chartData}
                showDots={chartData.length <= 20}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
