import type { AnalyticsRange } from "@/types/analytics";

export interface AnalyticsFilterState {
  range: AnalyticsRange;
  projectId: string;
  monitorId: string;
}

export function buildAnalyticsHref(
  basePath: string,
  filters: AnalyticsFilterState,
): string {
  const params = new URLSearchParams();
  if (filters.range !== "7d") params.set("range", filters.range);
  if (filters.projectId !== "all") params.set("projectId", filters.projectId);
  if (filters.monitorId !== "all") params.set("monitorId", filters.monitorId);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

const BUCKET_24H_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
});

const BUCKET_7D_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
});

const BUCKET_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
});

export function formatDurationMs(ms: number): string {
  if (ms <= 0) return "0m";
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return `${hours}h ${minutes}m`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return `${days}d ${remHours}h`;
}

export function formatBucketTime(isoString: string, range: AnalyticsRange): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  if (range === "24h") {
    return BUCKET_24H_FORMATTER.format(date);
  }

  if (range === "7d") {
    return BUCKET_7D_FORMATTER.format(date);
  }

  return BUCKET_DATE_FORMATTER.format(date);
}

export function getUptimeBadgeStyle(uptime: number | null): {
  label: string;
  className: string;
} {
  if (uptime === null) {
    return { label: "No Data", className: "bg-slate-100 text-slate-600" };
  }
  if (uptime >= 99.9) {
    return {
      label: "Excellent",
      className: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15",
    };
  }
  if (uptime >= 98) {
    return {
      label: "Healthy",
      className: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/15",
    };
  }
  if (uptime >= 95) {
    return {
      label: "Degraded",
      className: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15",
    };
  }
  return {
    label: "Critical",
    className: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15",
  };
}
