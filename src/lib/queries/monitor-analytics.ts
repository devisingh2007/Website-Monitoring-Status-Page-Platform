import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import type {
  MonitorAnalyticsPayload,
  MonitorAnalyticsRange,
} from "@/lib/monitor-analytics-types";
import CheckResult from "@/models/CheckResult";

export const MONITOR_ANALYTICS_RANGE_HOURS: Record<
  MonitorAnalyticsRange,
  number
> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
};

const SERIES_BUCKET_MS: Record<Exclude<MonitorAnalyticsRange, "24h">, number> =
  {
    "7d": 60 * 60 * 1000,
    "30d": 6 * 60 * 60 * 1000,
  };

export function isMonitorAnalyticsRange(
  value: string,
): value is MonitorAnalyticsRange {
  return value === "24h" || value === "7d" || value === "30d";
}

interface UptimeSummaryDoc {
  total: number;
  successful: number;
  failed: number;
}

interface ResponseStatsDoc {
  count: number;
  average: number | null;
  minimum: number | null;
  maximum: number | null;
}

interface ResponseSeriesDoc {
  checkedAt: Date;
  responseTime: number;
}

/**
 * Aggregates uptime counts and response-time trends for one monitor inside a time range.
 */
export async function getMonitorAnalytics(
  monitorId: string,
  range: MonitorAnalyticsRange = "24h",
): Promise<MonitorAnalyticsPayload> {
  "use cache";
  cacheLife("monitorAnalytics");
  cacheTag("monitor-analytics", `monitor-${monitorId}`);

  await connectDB();

  const hours = MONITOR_ANALYTICS_RANGE_HOURS[range];
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
  const monitorObjectId = new mongoose.Types.ObjectId(monitorId);

  const seriesPipeline: mongoose.PipelineStage.FacetPipelineStage[] =
    range === "24h"
      ? [
          {
            $match: {
              status: "success",
              responseTime: { $ne: null },
            },
          },
          { $sort: { checkedAt: -1 } },
          { $limit: 300 },
          { $sort: { checkedAt: 1 } },
          {
            $project: {
              _id: 0,
              checkedAt: 1,
              responseTime: 1,
            },
          },
        ]
      : [
          {
            $match: {
              status: "success",
              responseTime: { $ne: null },
            },
          },
          {
            $group: {
              _id: {
                $toDate: {
                  $subtract: [
                    { $toLong: "$checkedAt" },
                    {
                      $mod: [
                        { $toLong: "$checkedAt" },
                        SERIES_BUCKET_MS[range],
                      ],
                    },
                  ],
                },
              },
              responseTime: { $avg: "$responseTime" },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              checkedAt: "$_id",
              responseTime: { $round: ["$responseTime", 0] },
            },
          },
        ];

  const [facetResult] = await CheckResult.aggregate<{
    uptimeSummary: UptimeSummaryDoc[];
    responseStats: ResponseStatsDoc[];
    responseSeries: ResponseSeriesDoc[];
  }>([
    {
      $match: {
        monitorId: monitorObjectId,
        checkedAt: { $gte: cutoff },
      },
    },
    {
      $facet: {
        uptimeSummary: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              successful: {
                $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
              },
              failed: {
                $sum: { $cond: [{ $eq: ["$status", "failure"] }, 1, 0] },
              },
            },
          },
        ],
        responseStats: [
          {
            $match: {
              status: "success",
              responseTime: { $ne: null },
            },
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              average: { $avg: "$responseTime" },
              minimum: { $min: "$responseTime" },
              maximum: { $max: "$responseTime" },
            },
          },
        ],
        responseSeries: seriesPipeline,
      },
    },
  ]);

  const uptimeSummary = facetResult?.uptimeSummary[0] ?? {
    total: 0,
    successful: 0,
    failed: 0,
  };
  const responseStats = facetResult?.responseStats[0] ?? {
    count: 0,
    average: null,
    minimum: null,
    maximum: null,
  };
  const series = (facetResult?.responseSeries ?? []).map((point) => ({
    checkedAt: new Date(point.checkedAt).toISOString(),
    responseTime: Math.round(point.responseTime),
  }));

  const { total, successful, failed } = uptimeSummary;

  return {
    range,
    uptime: {
      total,
      successful,
      failed,
      uptime: total > 0 ? (successful / total) * 100 : 0,
      downtime: total > 0 ? (failed / total) * 100 : 0,
    },
    responseTime: {
      count: responseStats.count,
      average:
        responseStats.average !== null
          ? Math.round(responseStats.average)
          : null,
      minimum:
        responseStats.minimum !== null
          ? Math.round(responseStats.minimum)
          : null,
      maximum:
        responseStats.maximum !== null
          ? Math.round(responseStats.maximum)
          : null,
      series,
    },
  };
}
