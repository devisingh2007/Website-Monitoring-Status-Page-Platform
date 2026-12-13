"use client";

import Form from "next/form";
import { Filter, RotateCcw } from "lucide-react";
import type {
  CheckHistoryStatus,
  CheckHistoryTimeRange,
  HistoryMonitorOption,
} from "@/lib/queries/history";

export const HISTORY_TIME_RANGE_OPTIONS: Array<{
  label: string;
  shortLabel: string;
  value: CheckHistoryTimeRange;
}> = [
  { label: "Last 24 hours", shortLabel: "24h", value: "24h" },
  { label: "Last 7 days", shortLabel: "7d", value: "7d" },
  { label: "Last 30 days", shortLabel: "30d", value: "30d" },
  { label: "All time", shortLabel: "All", value: "all" },
];

const STATUS_OPTIONS: Array<{
  label: string;
  value: "all" | CheckHistoryStatus;
}> = [
  { label: "All", value: "all" },
  { label: "Success", value: "success" },
  { label: "Failure", value: "failure" },
];

interface HistoryFiltersBarProps {
  monitors: HistoryMonitorOption[];
  monitorId: string;
  status: "all" | CheckHistoryStatus;
  timeRange: CheckHistoryTimeRange;
  hasCustomFilters: boolean;
  onUpdateFilter: (
    nextValues: Partial<{
      monitorId: string;
      status: "all" | CheckHistoryStatus;
      range: CheckHistoryTimeRange;
    }>,
  ) => void;
  onReset: () => void;
}

export default function HistoryFiltersBar({
  monitors,
  monitorId,
  status,
  timeRange,
  hasCustomFilters,
  onUpdateFilter,
  onReset,
}: HistoryFiltersBarProps) {
  return (
    <Form
      action="/history"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="range" value={timeRange} />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Filter
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <select
              name="monitorId"
              aria-label="Filter by monitor"
              value={monitorId}
              onChange={(event) =>
                onUpdateFilter({ monitorId: event.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-8 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 sm:min-w-56"
            >
              <option value="all">All Monitors ({monitors.length})</option>
              {monitors.map((monitor) => (
                <option key={monitor._id} value={monitor._id}>
                  {monitor.name}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Filter by check result"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            {STATUS_OPTIONS.map((opt) => {
              const active = status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateFilter({ status: opt.value })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter by time range"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            {HISTORY_TIME_RANGE_OPTIONS.map((opt) => {
              const active = timeRange === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateFilter({ range: opt.value })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          {hasCustomFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>
    </Form>
  );
}
