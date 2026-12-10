import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import {
  checkMonitorAccess,
  getProjectScopeFilter,
} from "@/lib/auth/scoping";
import CheckResult from "@/models/CheckResult";
import Incident from "@/models/Incident";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import type { AnalyticsRange } from "@/types/analytics";

const RANGE_HOURS: Record<AnalyticsRange, number> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
  "90d": 24 * 90,
};

interface PopulatedMonitor {
  _id: mongoose.Types.ObjectId;
  name: string;
  url: string;
  type: "website" | "api";
  status: "operational" | "down" | "paused";
  lastResponseTime: number | null;
  lastCheckedAt: Date | null;
  projectId:
  | { _id: mongoose.Types.ObjectId; name: string }
  | mongoose.Types.ObjectId
  | null;
}

function buildTimeBuckets(range: AnalyticsRange, now: Date): Date[] {
  const buckets: Date[] = [];

  if (range === "24h") {
    const end = new Date(now);
    end.setUTCMinutes(0, 0, 0);
    for (let i = 23; i >= 0; i--) {
      const d = new Date(end);
      d.setUTCHours(end.getUTCHours() - i);
      buckets.push(d);
    }
    return buckets;
  }

  if (range === "7d") {
    const end = new Date(now);
    const alignedHour = Math.floor(end.getUTCHours() / 6) * 6;
    end.setUTCHours(alignedHour, 0, 0, 0);
    for (let i = 27; i >= 0; i--) {
      const d = new Date(end.getTime() - i * 6 * 60 * 60 * 1000);
      buckets.push(d);
    }
    return buckets;
  }

  const days = range === "30d" ? 30 : 90;
  const end = new Date(now);
  end.setUTCHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - i);
    buckets.push(d);
  }
  return buckets;
}

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const rangeParam = (searchParams.get("range") || "7d") as AnalyticsRange;
    const projectIdParam = searchParams.get("projectId");
    const monitorIdParam = searchParams.get("monitorId");

    if (!Object.hasOwn(RANGE_HOURS, rangeParam)) {
      return NextResponse.json(
        { success: false, message: "Invalid analytics time range" },
        { status: 400 },
      );
    }

    if (projectIdParam && projectIdParam !== "all" && !mongoose.Types.ObjectId.isValid(projectIdParam)) {
      return NextResponse.json(
        { success: false, message: "Invalid project ID" },
        { status: 400 },
      );
    }

    if (monitorIdParam && monitorIdParam !== "all" && !mongoose.Types.ObjectId.isValid(monitorIdParam)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 },
      );
    }

    let projects;
    let allMonitorsRaw: PopulatedMonitor[];

    if (auth.user.role === "admin") {
      [projects, allMonitorsRaw] = await Promise.all([
        Project.find({})
          .select("_id name slug")
          .sort({ name: 1 })
          .lean(),
        Monitor.find({})
          .populate("projectId", "name")
          .select(
            "_id name url type status projectId lastResponseTime lastCheckedAt",
          )
          .sort({ name: 1 })
          .lean<PopulatedMonitor[]>(),
      ]);

      if (
        projectIdParam &&
        projectIdParam !== "all" &&
        !projects.some((project) => project._id.toString() === projectIdParam)
      ) {
        return NextResponse.json(
          { success: false, message: "Project not found" },
          { status: 404 },
        );
      }
    } else {
      projects = await Project.find(getProjectScopeFilter(auth.user))
        .select("_id name slug")
        .sort({ name: 1 })
        .lean();

      if (
        projectIdParam &&
        projectIdParam !== "all" &&
        !projects.some((project) => project._id.toString() === projectIdParam)
      ) {
        const projectExists = await Project.exists({ _id: projectIdParam });
        return NextResponse.json(
          {
            success: false,
            message: projectExists
              ? "Forbidden: You do not have access to this project's analytics"
              : "Project not found",
          },
          { status: projectExists ? 403 : 404 },
        );
      }

      const accessibleProjectIds = projects.map((project) => project._id);

      allMonitorsRaw =
        accessibleProjectIds.length === 0
          ? []
          : await Monitor.find({ projectId: { $in: accessibleProjectIds } })
              .populate("projectId", "name")
              .select(
                "_id name url type status projectId lastResponseTime lastCheckedAt",
              )
              .sort({ name: 1 })
              .lean<PopulatedMonitor[]>();
    }

    if (
      monitorIdParam &&
      monitorIdParam !== "all" &&
      !allMonitorsRaw.some((monitor) => monitor._id.toString() === monitorIdParam)
    ) {
      const access = await checkMonitorAccess(auth.user, monitorIdParam);
      if (!access.exists) {
        return NextResponse.json(
          { success: false, message: "Monitor not found" },
          { status: 404 },
        );
      }
      if (!access.allowed) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Forbidden: You do not have access to this monitor's analytics",
          },
          { status: 403 },
        );
      }
    }

    const normalizedMonitors = allMonitorsRaw.map((m) => {
      const populatedProject =
        m.projectId && typeof m.projectId === "object" && "name" in m.projectId
          ? m.projectId
          : null;
      return {
        _id: m._id.toString(),
        objectId: m._id,
        name: m.name,
        url: m.url,
        type: m.type,
        status: m.status,
        projectId: populatedProject ? populatedProject._id.toString() : null,
        projectName: populatedProject ? populatedProject.name : "Unassigned",
        lastResponseTime: m.lastResponseTime ?? null,
        lastCheckedAt: m.lastCheckedAt ? m.lastCheckedAt.toISOString() : null,
      };
    });

    const filteredMonitors = normalizedMonitors.filter((m) => {
      if (projectIdParam && projectIdParam !== "all" && m.projectId !== projectIdParam) {
        return false;
      }
      if (monitorIdParam && monitorIdParam !== "all" && m._id !== monitorIdParam) {
        return false;
      }
      return true;
    });

    const now = new Date();
    const from = new Date(now.getTime() - RANGE_HOURS[rangeParam] * 60 * 60 * 1000);
    const targetMonitorIds = filteredMonitors.map((m) => m.objectId);

    const bucketUnit = rangeParam === "24h" || rangeParam === "7d" ? "hour" : "day";
    const binSize = rangeParam === "7d" ? 6 : 1;

    let perMonitorAgg: Array<{
      _id: mongoose.Types.ObjectId;
      totalChecks: number;
      successfulChecks: number;
      failedChecks: number;
      avgResponseTime: number | null;
      minResponseTime: number | null;
      maxResponseTime: number | null;
    }> = [];

    let trendAgg: Array<{
      _id: Date;
      totalChecks: number;
      successfulChecks: number;
      failedChecks: number;
      avgResponseTime: number | null;
      minResponseTime: number | null;
      maxResponseTime: number | null;
    }> = [];

    let incidents: Array<{
      monitorId: mongoose.Types.ObjectId;
      status: string;
      startedAt: Date;
      resolvedAt?: Date | null;
    }> = [];

    if (targetMonitorIds.length > 0) {
      const [facetRows, fetchedIncidents] = await Promise.all([
        CheckResult.aggregate<{
          perMonitor: typeof perMonitorAgg;
          trend: typeof trendAgg;
        }>([
          {
            $match: {
              monitorId: { $in: targetMonitorIds },
              checkedAt: { $gte: from, $lte: now },
            },
          },
          {
            $facet: {
              perMonitor: [
                {
                  $group: {
                    _id: "$monitorId",
                    totalChecks: { $sum: 1 },
                    successfulChecks: {
                      $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
                    },
                    failedChecks: {
                      $sum: { $cond: [{ $eq: ["$status", "failure"] }, 1, 0] },
                    },
                    avgResponseTime: {
                      $avg: {
                        $cond: [{ $eq: ["$status", "success"] }, "$responseTime", null],
                      },
                    },
                    minResponseTime: {
                      $min: {
                        $cond: [{ $eq: ["$status", "success"] }, "$responseTime", null],
                      },
                    },
                    maxResponseTime: {
                      $max: {
                        $cond: [{ $eq: ["$status", "success"] }, "$responseTime", null],
                      },
                    },
                  },
                },
              ],
              trend: [
                {
                  $group: {
                    _id: {
                      $dateTrunc: {
                        date: "$checkedAt",
                        unit: bucketUnit,
                        binSize,
                        timezone: "UTC",
                      },
                    },
                    totalChecks: { $sum: 1 },
                    successfulChecks: {
                      $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
                    },
                    failedChecks: {
                      $sum: { $cond: [{ $eq: ["$status", "failure"] }, 1, 0] },
                    },
                    avgResponseTime: {
                      $avg: {
                        $cond: [{ $eq: ["$status", "success"] }, "$responseTime", null],
                      },
                    },
                    minResponseTime: {
                      $min: {
                        $cond: [{ $eq: ["$status", "success"] }, "$responseTime", null],
                      },
                    },
                    maxResponseTime: {
                      $max: {
                        $cond: [{ $eq: ["$status", "success"] }, "$responseTime", null],
                      },
                    },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            },
          },
        ]),
        Incident.find({
          monitorId: { $in: targetMonitorIds },
          startedAt: { $lte: now },
          $or: [{ resolvedAt: null }, { resolvedAt: { $gte: from } }],
        })
          .select("monitorId status startedAt resolvedAt")
          .lean(),
      ]);

      perMonitorAgg = facetRows[0]?.perMonitor ?? [];
      trendAgg = facetRows[0]?.trend ?? [];
      incidents = fetchedIncidents;
    }

    const downtimeByMonitor = new Map<string, number>();
    let globalLongestDowntimeMs = 0;
    let activeIncidents = 0;

    for (const incident of incidents) {
      if (incident.status !== "resolved") activeIncidents += 1;

      const startMs = Math.max(new Date(incident.startedAt).getTime(), from.getTime());
      const endMs = Math.min(
        incident.resolvedAt ? new Date(incident.resolvedAt).getTime() : now.getTime(),
        now.getTime(),
      );

      if (endMs > startMs) {
        const duration = endMs - startMs;
        globalLongestDowntimeMs = Math.max(globalLongestDowntimeMs, duration);
        const key = incident.monitorId.toString();
        downtimeByMonitor.set(key, Math.max(downtimeByMonitor.get(key) ?? 0, duration));
      }
    }

    const monitorStatsMap = new Map(
      perMonitorAgg.map((row) => [row._id.toString(), row]),
    );

    const monitorRows = filteredMonitors.map((monitor) => {
      const stats = monitorStatsMap.get(monitor._id);
      const totalChecks = stats?.totalChecks ?? 0;
      const successfulChecks = stats?.successfulChecks ?? 0;
      const failedChecks = stats?.failedChecks ?? 0;

      return {
        _id: monitor._id,
        name: monitor.name,
        url: monitor.url,
        type: monitor.type,
        status: monitor.status,
        projectId: monitor.projectId,
        projectName: monitor.projectName,
        totalChecks,
        successfulChecks,
        failedChecks,
        uptimePercentage:
          totalChecks > 0
            ? Number(((successfulChecks / totalChecks) * 100).toFixed(2))
            : null,
        avgResponseTime:
          stats?.avgResponseTime != null ? Math.round(stats.avgResponseTime) : null,
        minResponseTime: stats?.minResponseTime ?? null,
        maxResponseTime: stats?.maxResponseTime ?? null,
        longestDowntimeMs: downtimeByMonitor.get(monitor._id) ?? 0,
        lastResponseTime: monitor.lastResponseTime,
        lastCheckedAt: monitor.lastCheckedAt,
      };
    });

    const totalChecks = monitorRows.reduce((acc, row) => acc + row.totalChecks, 0);
    const successfulChecks = monitorRows.reduce((acc, row) => acc + row.successfulChecks, 0);
    const failedChecks = monitorRows.reduce((acc, row) => acc + row.failedChecks, 0);

    let weightedLatencySum = 0;
    let latencyCount = 0;
    let globalMinLatency: number | null = null;
    let globalMaxLatency: number | null = null;

    for (const row of perMonitorAgg) {
      if (row.avgResponseTime != null && row.successfulChecks > 0) {
        weightedLatencySum += row.avgResponseTime * row.successfulChecks;
        latencyCount += row.successfulChecks;
      }
      if (row.minResponseTime != null) {
        globalMinLatency =
          globalMinLatency === null
            ? row.minResponseTime
            : Math.min(globalMinLatency, row.minResponseTime);
      }
      if (row.maxResponseTime != null) {
        globalMaxLatency =
          globalMaxLatency === null
            ? row.maxResponseTime
            : Math.max(globalMaxLatency, row.maxResponseTime);
      }
    }

    const uptimePercentage =
      totalChecks > 0 ? Number(((successfulChecks / totalChecks) * 100).toFixed(2)) : null;

    const trendMap = new Map(
      trendAgg.map((item) => [new Date(item._id).getTime(), item]),
    );

    const buckets = buildTimeBuckets(rangeParam, now);
    const trend = buckets.map((bucket) => {
      const point = trendMap.get(bucket.getTime());
      const bucketTotal = point?.totalChecks ?? 0;
      const bucketSuccess = point?.successfulChecks ?? 0;

      return {
        time: bucket.toISOString(),
        totalChecks: bucketTotal,
        successfulChecks: bucketSuccess,
        failedChecks: point?.failedChecks ?? 0,
        uptimePercentage:
          bucketTotal > 0
            ? Number(((bucketSuccess / bucketTotal) * 100).toFixed(2))
            : null,
        avgResponseTime:
          point?.avgResponseTime != null ? Math.round(point.avgResponseTime) : null,
        minResponseTime: point?.minResponseTime ?? null,
        maxResponseTime: point?.maxResponseTime ?? null,
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          range: rangeParam,
          from: from.toISOString(),
          to: now.toISOString(),
          summary: {
            totalMonitors: filteredMonitors.length,
            operationalMonitors: filteredMonitors.filter((m) => m.status === "operational").length,
            downMonitors: filteredMonitors.filter((m) => m.status === "down").length,
            pausedMonitors: filteredMonitors.filter((m) => m.status === "paused").length,
            totalChecks,
            successfulChecks,
            failedChecks,
            uptimePercentage,
            downtimePercentage:
              uptimePercentage !== null
                ? Number((100 - uptimePercentage).toFixed(2))
                : null,
            avgResponseTime:
              latencyCount > 0 ? Math.round(weightedLatencySum / latencyCount) : null,
            minResponseTime: globalMinLatency,
            maxResponseTime: globalMaxLatency,
            longestDowntimeMs: globalLongestDowntimeMs,
            totalIncidents: incidents.length,
            activeIncidents,
          },
          trend,
          monitors: monitorRows,
          filters: {
            projects: projects.map((p) => ({
              _id: p._id.toString(),
              name: p.name,
              slug: p.slug,
            })),
            monitors: normalizedMonitors.map((m) => ({
              _id: m._id,
              name: m.name,
              url: m.url,
              type: m.type,
              status: m.status,
              projectId: m.projectId,
              projectName: m.projectName,
            })),
          },
        },
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Analytics Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load analytics data" },
      { status: 500 },
    );
  }
}
