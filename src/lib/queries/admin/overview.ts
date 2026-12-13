import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import CheckResult from "@/models/CheckResult";
import CronLock from "@/models/CronLock";
import Incident from "@/models/Incident";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import Settings, { SETTINGS_ID } from "@/models/Settings";
import User from "@/models/User";

export interface AdminOverviewData {
  users: {
    total: number;
    admins: number;
    clients: number;
    active: number;
    disabled: number;
  };
  projects: {
    total: number;
    active: number;
    unassigned: number;
  };
  monitors: {
    total: number;
    operational: number;
    down: number;
    paused: number;
  };
  incidents: {
    total: number;
    open: number;
  };
  checksLast24h: {
    totalChecks: number;
    successfulChecks: number;
    failedChecks: number;
    uptimePercentage: number | null;
  };
  system: {
    cronConfigured: boolean;
    cronLockActive: boolean;
    cronLockExpiresAt: string | null;
    workspaceName: string;
    maintenanceMode: boolean;
    maintenanceMessage: string;
  };
  recentUsers: Array<{
    id: string;
    name: string;
    email: string;
    role: "admin" | "client";
    isActive: boolean;
    lastLoginAt: string | null;
    createdAt: string;
  }>;
}

/**
 * Aggregates global platform metrics, recent accounts, and cron system status for admins.
 */
export async function getAdminOverviewData(): Promise<AdminOverviewData> {
  "use cache";
  cacheLife("dashboardMetrics");
  cacheTag(
    CACHE_TAGS.adminOverview,
    CACHE_TAGS.users,
    CACHE_TAGS.projects,
    CACHE_TAGS.monitors,
    CACHE_TAGS.incidents,
  );

  await connectDB();

  const now = new Date();
  const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    userCounts,
    projectCounts,
    monitorCounts,
    incidentCounts,
    checksAgg,
    cronLock,
    settings,
    recentUsers,
  ] = await Promise.all([
    User.aggregate<{
      _id: { role: string; isActive: boolean };
      count: number;
    }>([
      {
        $group: {
          _id: { role: "$role", isActive: "$isActive" },
          count: { $sum: 1 },
        },
      },
    ]),
    Project.aggregate<{
      _id: { isActive: boolean; unassigned: boolean };
      count: number;
    }>([
      {
        $group: {
          _id: {
            isActive: "$isActive",
            unassigned: { $eq: ["$userId", null] },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Monitor.aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Incident.aggregate<{ _id: boolean; count: number }>([
      {
        $group: {
          _id: { $ne: ["$status", "resolved"] },
          count: { $sum: 1 },
        },
      },
    ]),
    CheckResult.aggregate<{
      totalChecks: number;
      successfulChecks: number;
    }>([
      {
        $match: {
          checkedAt: { $gte: last24Hours, $lte: now },
        },
      },
      {
        $group: {
          _id: null,
          totalChecks: { $sum: 1 },
          successfulChecks: {
            $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
          },
        },
      },
    ]),
    CronLock.findById("monitor-check").select("expiresAt updatedAt").lean(),
    Settings.findById(SETTINGS_ID)
      .select("workspaceName maintenanceMode maintenanceMessage")
      .lean(),
    User.find()
      .select("name email role isActive lastLoginAt createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  let totalUsers = 0;
  let adminCount = 0;
  let clientCount = 0;
  let activeUsers = 0;
  let disabledUsers = 0;
  for (const row of userCounts) {
    totalUsers += row.count;
    if (row._id.role === "admin") adminCount += row.count;
    else if (row._id.role === "client") clientCount += row.count;
    if (row._id.isActive) activeUsers += row.count;
    else disabledUsers += row.count;
  }

  let totalProjects = 0;
  let activeProjects = 0;
  let unassignedProjects = 0;
  for (const row of projectCounts) {
    totalProjects += row.count;
    if (row._id.isActive) activeProjects += row.count;
    if (row._id.unassigned) unassignedProjects += row.count;
  }

  let totalMonitors = 0;
  let operationalMonitors = 0;
  let downMonitors = 0;
  let pausedMonitors = 0;
  for (const row of monitorCounts) {
    totalMonitors += row.count;
    if (row._id === "operational") operationalMonitors = row.count;
    else if (row._id === "down") downMonitors = row.count;
    else if (row._id === "paused") pausedMonitors = row.count;
  }

  let totalIncidents = 0;
  let openIncidents = 0;
  for (const row of incidentCounts) {
    totalIncidents += row.count;
    if (row._id === true) openIncidents = row.count;
  }

  const totalChecks = checksAgg[0]?.totalChecks ?? 0;
  const successfulChecks = checksAgg[0]?.successfulChecks ?? 0;
  const uptimePercentage =
    totalChecks > 0
      ? Number(((successfulChecks / totalChecks) * 100).toFixed(2))
      : null;

  return {
    users: {
      total: totalUsers,
      admins: adminCount,
      clients: clientCount,
      active: activeUsers,
      disabled: disabledUsers,
    },
    projects: {
      total: totalProjects,
      active: activeProjects,
      unassigned: unassignedProjects,
    },
    monitors: {
      total: totalMonitors,
      operational: operationalMonitors,
      down: downMonitors,
      paused: pausedMonitors,
    },
    incidents: {
      total: totalIncidents,
      open: openIncidents,
    },
    checksLast24h: {
      totalChecks,
      successfulChecks,
      failedChecks: totalChecks - successfulChecks,
      uptimePercentage,
    },
    system: {
      cronConfigured: Boolean(process.env.CRON_SECRET?.trim()),
      cronLockActive: Boolean(cronLock && cronLock.expiresAt > now),
      cronLockExpiresAt: cronLock?.expiresAt
        ? new Date(cronLock.expiresAt).toISOString()
        : null,
      workspaceName: settings?.workspaceName ?? "ArgusSiteSentinel",
      maintenanceMode: settings?.maintenanceMode ?? false,
      maintenanceMessage: settings?.maintenanceMessage ?? "",
    },
    recentUsers: recentUsers.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt
        ? new Date(user.lastLoginAt).toISOString()
        : null,
      createdAt: new Date(user.createdAt).toISOString(),
    })),
  };
}
