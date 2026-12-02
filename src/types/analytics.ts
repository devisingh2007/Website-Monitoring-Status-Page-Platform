export type AnalyticsRange = "24h" | "7d" | "30d" | "90d";

export interface AnalyticsProjectOption {
  _id: string;
  name: string;
  slug: string;
}

export interface AnalyticsMonitorOption {
  _id: string;
  name: string;
  url: string;
  type: "website" | "api";
  status: "operational" | "down" | "paused";
  projectId: string | null;
  projectName: string;
}

export interface AnalyticsSummary {
  totalMonitors: number;
  operationalMonitors: number;
  downMonitors: number;
  pausedMonitors: number;
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
  uptimePercentage: number | null;
  downtimePercentage: number | null;
  avgResponseTime: number | null;
  minResponseTime: number | null;
  maxResponseTime: number | null;
  longestDowntimeMs: number;
  totalIncidents: number;
  activeIncidents: number;
}

export interface AnalyticsTrendPoint {
  time: string;
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
  uptimePercentage: number | null;
  avgResponseTime: number | null;
  minResponseTime: number | null;
  maxResponseTime: number | null;
}

export interface MonitorAnalyticsRow {
  _id: string;
  name: string;
  url: string;
  type: "website" | "api";
  status: "operational" | "down" | "paused";
  projectId: string | null;
  projectName: string;
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
  uptimePercentage: number | null;
  avgResponseTime: number | null;
  minResponseTime: number | null;
  maxResponseTime: number | null;
  longestDowntimeMs: number;
  lastResponseTime: number | null;
  lastCheckedAt: string | null;
}

export interface AnalyticsData {
  range: AnalyticsRange;
  from: string;
  to: string;
  summary: AnalyticsSummary;
  trend: AnalyticsTrendPoint[];
  monitors: MonitorAnalyticsRow[];
  filters: {
    projects: AnalyticsProjectOption[];
    monitors: AnalyticsMonitorOption[];
  };
}

export interface AnalyticsApiResponse {
  success: boolean;
  message?: string;
  data: AnalyticsData;
}
