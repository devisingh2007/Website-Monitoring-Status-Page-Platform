import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import mongoose from "mongoose";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { CACHE_TAGS, userDashboardTag } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import CheckResult from "@/models/CheckResult";
import Incident from "@/models/Incident";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import type { UserRole } from "@/models/User";
import type { CheckInfo, DashboardData, IncidentInfo } from "@/types/dashboard";

interface HourlyTrendAggRow {
  _id: Date;
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
}

interface PopulatedMonitorRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  url?: string;
  type?: "website" | "api";
  status?: string;
}

interface LeanRecentIncident {
  _id: mongoose.Types.ObjectId;
  title: string;
  severity: "minor" | "major" | "critical";
  status: string;
  startedAt: Date;
  monitorId?: PopulatedMonitorRef | mongoose.Types.ObjectId | null;
}

interface LeanRecentCheck {
  _id: mongoose.Types.ObjectId;
  status: "success" | "failure";
  statusCode?: number | null;
  responseTime?: number | null;
  checkedAt: Date;
  monitorId?: PopulatedMonitorRef | mongoose.Types.ObjectId | null;
}

function serializePopulatedMonitor(
  monitorRef: PopulatedMonitorRef | mongoose.Types.ObjectId | null | undefined,
) {
  if (
    !monitorRef ||
    typeof monitorRef !== "object" ||
    !("name" in monitorRef)
  ) {
    return null;
  }

  return {
    _id: monitorRef._id.toString(),
    name: monitorRef.name,
    url: monitorRef.url,
    type: monitorRef.type,
    status: monitorRef.status,
  };
}

function buildHourlyTrend(now: Date, trendRows: HourlyTrendAggRow[]) {
  const hourlyMap = new Map(
    trendRows.map((item) => [new Date(item._id).getTime(), item]),
  );

  const currentHour = new Date(now);
  currentHour.setUTCMinutes(0, 0, 0);

  return Array.from({ length: 24 }, (_, index) => {
    const hour = new Date(currentHour);
    hour.setUTCHours(currentHour.getUTCHours() - (23 - index));

    const result = hourlyMap.get(hour.getTime());

    return {
      time: hour.toISOString(),
      totalChecks: result?.totalChecks ?? 0,
      successfulChecks: result?.successfulChecks ?? 0,
      failedChecks: result?.failedChecks ?? 0,
    };
  });
}

/**
 * Queries and serializes workspace dashboard metrics, 24h uptime trend, and recent activity.
 */
async function getCachedDashboardData(
  userId: string,
  role: UserRole,
): Promise<DashboardData> {
  "use cache";
  cacheLife("dashboardMetrics");
  cacheTag(
    CACHE_TAGS.dashboard,
    userDashboardTag(userId),
    CACHE_TAGS.monitors,
    CACHE_TAGS.incidents,
  );

  await connectDB();

  const now = new Date();
  const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  let accessibleMonitorIds: mongoose.Types.ObjectId[] | null = null;
  if (role !== "admin") {
    const projects = await Project.find({
      userId: new mongoose.Types.ObjectId(userId),
    })
      .select("_id")
      .lean();

    if (projects.length === 0) {
      accessibleMonitorIds = [];
    } else {
      const monitors = await Monitor.find({
        projectId: { $in: projects.map((project) => project._id) },
      })
        .select("_id")
        .lean();
      accessibleMonitorIds = monitors.map((monitor) => monitor._id);
    }
  }

  if (accessibleMonitorIds !== null && accessibleMonitorIds.length === 0) {
    return {
      summary: {
        totalMonitors: 0,
        operationalMonitors: 0,
        downMonitors: 0,
        pausedMonitors: 0,
        activeIncidents: 0,
      },
      uptime: {
        percentage: null,
        totalChecks: 0,
        successfulChecks: 0,
        failedChecks: 0,
        period: "24 hours",
      },
      uptimeTrend: buildHourlyTrend(now, []),
      recentIncidents: [],
      recentChecks: [],
    };
  }

  const monitorScope =
    accessibleMonitorIds === null ? {} : { _id: { $in: accessibleMonitorIds } };
  const monitorRefScope =
    accessibleMonitorIds === null
      ? {}
      : { monitorId: { $in: accessibleMonitorIds } };

  const [
    monitorStatusCounts,
    activeIncidents,
    rawRecentIncidents,
    rawRecentChecks,
    uptimeTrend,
  ] = await Promise.all([
    Monitor.aggregate<{ _id: string; count: number }>([
      { $match: monitorScope },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Incident.countDocuments({
      ...monitorRefScope,
      status: { $ne: "resolved" },
    }),
    Incident.find(monitorRefScope)
      .select("monitorId title severity status startedAt resolvedAt")
      .populate("monitorId", "name url type status")
      .sort({ startedAt: -1 })
      .limit(5)
      .lean<LeanRecentIncident[]>(),
    CheckResult.find(monitorRefScope)
      .select("monitorId status statusCode responseTime errorMessage checkedAt")
      .populate("monitorId", "name url type status")
      .sort({ checkedAt: -1 })
      .limit(5)
      .lean<LeanRecentCheck[]>(),
    CheckResult.aggregate<HourlyTrendAggRow>([
      {
        $match: {
          ...monitorRefScope,
          checkedAt: {
            $gte: last24Hours,
            $lte: now,
          },
        },
      },
      {
        $group: {
          _id: {
            $dateTrunc: {
              date: "$checkedAt",
              unit: "hour",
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
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]),
  ]);

  let totalMonitors = 0;
  let operationalMonitors = 0;
  let downMonitors = 0;
  let pausedMonitors = 0;
  for (const row of monitorStatusCounts) {
    totalMonitors += row.count;
    if (row._id === "operational") operationalMonitors = row.count;
    else if (row._id === "down") downMonitors = row.count;
    else if (row._id === "paused") pausedMonitors = row.count;
  }

  let totalChecks = 0;
  let successfulChecks = 0;
  for (const row of uptimeTrend) {
    totalChecks += row.totalChecks;
    successfulChecks += row.successfulChecks;
  }
  const failedChecks = totalChecks - successfulChecks;
  const uptimePercentage =
    totalChecks > 0
      ? Number(((successfulChecks / totalChecks) * 100).toFixed(2))
      : null;

  const recentIncidents: IncidentInfo[] = rawRecentIncidents.map(
    (incident) => ({
      _id: incident._id.toString(),
      title: incident.title,
      severity: incident.severity,
      status: incident.status,
      startedAt: new Date(incident.startedAt).toISOString(),
      monitorId: serializePopulatedMonitor(incident.monitorId),
    }),
  );

  const recentChecks: CheckInfo[] = rawRecentChecks.map((check) => ({
    _id: check._id.toString(),
    status: check.status,
    statusCode: check.statusCode ?? null,
    responseTime: check.responseTime ?? null,
    checkedAt: new Date(check.checkedAt).toISOString(),
    monitorId: serializePopulatedMonitor(check.monitorId),
  }));

  return {
    summary: {
      totalMonitors,
      operationalMonitors,
      downMonitors,
      pausedMonitors,
      activeIncidents,
    },
    uptime: {
      percentage: uptimePercentage,
      totalChecks,
      successfulChecks,
      failedChecks,
      period: "24 hours",
    },
    uptimeTrend: buildHourlyTrend(now, uptimeTrend),
    recentIncidents,
    recentChecks,
  };
}

/**
 * Queries and serializes workspace dashboard metrics, 24h uptime trend, and recent activity.
 */
export async function getDashboardData(
  user: AuthenticatedUser,
): Promise<DashboardData> {
  return getCachedDashboardData(user.id, user.role);
}
