import { Activity, CheckCircle2, Gauge, XCircle } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { CheckHistoryPayload } from "@/lib/queries/history";

interface HistorySummaryCardsProps {
  summary: CheckHistoryPayload["summary"];
  activeRangeLabel: string;
}

export default function HistorySummaryCards({
  summary,
  activeRangeLabel,
}: HistorySummaryCardsProps) {
  const successRate = summary.total
    ? Number(((summary.successes / summary.total) * 100).toFixed(1))
    : null;

  const avgResponse =
    summary.averageResponseTime !== null
      ? Math.round(summary.averageResponseTime)
      : null;

  return (
    <section
      aria-label="Check history summary"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">Total Checks</p>
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
            <Activity size={19} aria-hidden="true" />
          </div>
        </div>
        <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
          {formatNumber(summary.total)}
        </p>
        <p className="mt-1.5 text-xs text-slate-500">{activeRangeLabel}</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">Success Rate</p>
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
            <CheckCircle2 size={19} aria-hidden="true" />
          </div>
        </div>
        <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
          {successRate === null ? "—" : `${successRate}%`}
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${successRate ?? 0}%` }}
            />
          </div>
          <span className="text-xs font-medium text-emerald-700">
            {formatNumber(summary.successes)} passed
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">Failed Checks</p>
          <div className="rounded-xl bg-red-50 p-2.5 text-red-600">
            <XCircle size={19} aria-hidden="true" />
          </div>
        </div>
        <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
          {formatNumber(summary.failures)}
        </p>
        <p className="mt-1.5 text-xs text-slate-500">
          {summary.total > 0
            ? `${((summary.failures / summary.total) * 100).toFixed(1)}% failure rate`
            : "No checks recorded"}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-500">
            Avg. Response Time
          </p>
          <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
            <Gauge size={19} aria-hidden="true" />
          </div>
        </div>
        <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
          {avgResponse === null ? "—" : `${avgResponse} ms`}
        </p>
        <p className="mt-1.5 text-xs text-slate-500">
          {avgResponse === null
            ? "Waiting for response metrics"
            : avgResponse < 300
              ? "Healthy latency"
              : avgResponse < 1000
                ? "Moderate latency"
                : "High latency detected"}
        </p>
      </div>
    </section>
  );
}
