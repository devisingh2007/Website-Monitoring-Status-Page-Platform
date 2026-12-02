import type { AnalyticsRange } from "@/types/analytics";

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
    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (range === "7d") {
    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
    });
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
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
