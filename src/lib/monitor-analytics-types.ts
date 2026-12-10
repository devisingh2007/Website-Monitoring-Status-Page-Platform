export type MonitorAnalyticsRange = "24h" | "7d" | "30d";

export interface MonitorResponseSeriesPoint {
  checkedAt: string;
  responseTime: number;
}

export interface MonitorAnalyticsPayload {
  range: MonitorAnalyticsRange;
  uptime: {
    total: number;
    successful: number;
    failed: number;
    uptime: number;
    downtime: number;
  };
  responseTime: {
    count: number;
    average: number | null;
    minimum: number | null;
    maximum: number | null;
    series: MonitorResponseSeriesPoint[];
  };
}
