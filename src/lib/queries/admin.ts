import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import mongoose from "mongoose";
import { CACHE_TAGS } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import CheckResult from "@/models/CheckResult";
import CronLock from "@/models/CronLock";
import Incident from "@/models/Incident";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import Settings, { SETTINGS_ID } from "@/models/Settings";
import User from "@/models/User";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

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

export interface AdminMonitorRow {
  id: string;
  name: string;
  url: string;
  type: "website" | "api";
  status: "operational" | "down" | "paused";
  enabled: boolean;
  interval: number;
  failureCount: number;
  lastCheckedAt: string | null;
  lastResponseTime: number | null;
  project: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
  } | null;
  owner: {
    id: string;
    name: string;
    email: string;
    role: "admin" | "client";
  } | null;
}

export type AdminMonitorsQueryResult =
  | {
      ok: true;
      pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
      data: AdminMonitorRow[];
    }
  | { ok: false; status: 400; message: string };

interface PopulatedAdminMonitorProject {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  isActive: boolean;
  userId?: mongoose.Types.ObjectId | null;
}

/**
 * Loads paginated global monitors with project and owner context for admins.
 */
export async function getAdminMonitorsData({
  search = "",
  status = "all",
  projectId = "all",
  userId = "all",
  page = 1,
  limit = 20,
}: {
  search?: string;
  status?: string;
  projectId?: string;
  userId?: string;
  page?: number;
  limit?: number;
} = {}): Promise<AdminMonitorsQueryResult> {
  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 50
  ) {
    return { ok: false, status: 400, message: "Invalid pagination parameters" };
  }

  if (!["all", "operational", "down", "paused"].includes(status)) {
    return {
      ok: false,
      status: 400,
      message: "Invalid monitor status filter",
    };
  }

  if (projectId !== "all" && !mongoose.Types.ObjectId.isValid(projectId)) {
    return { ok: false, status: 400, message: "Invalid project ID filter" };
  }

  if (
    userId !== "all" &&
    userId !== "unassigned" &&
    !mongoose.Types.ObjectId.isValid(userId)
  ) {
    return { ok: false, status: 400, message: "Invalid user ID filter" };
  }

  await connectDB();

  const trimmedSearch = search.trim();
  const filter: Record<string, unknown> = {};

  if (status !== "all") {
    filter.status = status;
  }

  if (trimmedSearch) {
    const escaped = escapeRegex(trimmedSearch.slice(0, 80));
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { url: { $regex: escaped, $options: "i" } },
    ];
  }

  if (userId !== "all") {
    const projectOwnerFilter: Record<string, unknown> =
      userId === "unassigned"
        ? { userId: null }
        : { userId: new mongoose.Types.ObjectId(userId) };

    if (projectId !== "all") {
      projectOwnerFilter._id = new mongoose.Types.ObjectId(projectId);
    }

    const matchingProjects = await Project.find(projectOwnerFilter)
      .select("_id")
      .lean();

    if (matchingProjects.length === 0) {
      return {
        ok: true,
        pagination: { total: 0, page, limit, totalPages: 0 },
        data: [],
      };
    }

    filter.projectId = {
      $in: matchingProjects.map((project) => project._id),
    };
  } else if (projectId !== "all") {
    filter.projectId = new mongoose.Types.ObjectId(projectId);
  }

  const skip = (page - 1) * limit;

  const [monitors, total] = await Promise.all([
    Monitor.find(filter)
      .select(
        "name url type status enabled interval failureCount lastCheckedAt lastResponseTime projectId",
      )
      .populate("projectId", "name slug isActive userId")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Monitor.countDocuments(filter),
  ]);

  const ownerIdSet = new Set<string>();
  for (const monitor of monitors) {
    const project =
      monitor.projectId &&
      typeof monitor.projectId === "object" &&
      "name" in monitor.projectId
        ? (monitor.projectId as unknown as PopulatedAdminMonitorProject)
        : null;
    if (project?.userId) {
      ownerIdSet.add(project.userId.toString());
    }
  }

  const ownerMap = new Map<
    string,
    { id: string; name: string; email: string; role: "admin" | "client" }
  >();

  if (ownerIdSet.size > 0) {
    const owners = await User.find({
      _id: {
        $in: [...ownerIdSet].map((id) => new mongoose.Types.ObjectId(id)),
      },
    })
      .select("name email role")
      .lean();

    for (const owner of owners) {
      ownerMap.set(owner._id.toString(), {
        id: owner._id.toString(),
        name: owner.name,
        email: owner.email,
        role: owner.role,
      });
    }
  }

  return {
    ok: true,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
    data: monitors.map((monitor) => {
      const project =
        monitor.projectId &&
        typeof monitor.projectId === "object" &&
        "name" in monitor.projectId
          ? (monitor.projectId as unknown as PopulatedAdminMonitorProject)
          : null;

      const owner = project?.userId
        ? ownerMap.get(project.userId.toString()) ?? null
        : null;

      return {
        id: monitor._id.toString(),
        name: monitor.name,
        url: monitor.url,
        type: monitor.type,
        status: monitor.status,
        enabled: monitor.enabled,
        interval: monitor.interval,
        failureCount: monitor.failureCount,
        lastCheckedAt: monitor.lastCheckedAt
          ? new Date(monitor.lastCheckedAt).toISOString()
          : null,
        lastResponseTime: monitor.lastResponseTime ?? null,
        project: project
          ? {
              id: project._id.toString(),
              name: project.name,
              slug: project.slug,
              isActive: project.isActive,
            }
          : null,
        owner,
      };
    }),
  };
}

export interface AdminOwnerOption {
  id: string;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
}

export interface AdminProjectRow {
  id: string;
  name: string;
  description: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  owner: AdminOwnerOption | null;
  monitors: {
    total: number;
    operational: number;
    down: number;
    paused: number;
  };
}

export type AdminProjectsQueryResult =
  | {
      ok: true;
      pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
      owners?: AdminOwnerOption[];
      data: AdminProjectRow[];
    }
  | { ok: false; status: 400; message: string };

interface PopulatedProjectOwnerDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
}

const MAX_OWNER_OPTIONS = 100;

/**
 * Loads paginated admin projects with monitor rollups and bounded owner filter options.
 */
export async function getAdminProjectsData({
  search = "",
  owner = "all",
  status = "all",
  page = 1,
  limit = 20,
  includeOwners = true,
}: {
  search?: string;
  owner?: string;
  status?: string;
  page?: number;
  limit?: number;
  includeOwners?: boolean;
} = {}): Promise<AdminProjectsQueryResult> {
  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 50
  ) {
    return { ok: false, status: 400, message: "Invalid pagination parameters" };
  }

  if (!["all", "active", "inactive"].includes(status)) {
    return { ok: false, status: 400, message: "Invalid status filter" };
  }

  const filter: Record<string, unknown> = {};

  if (owner === "unassigned") {
    filter.userId = null;
  } else if (owner !== "all") {
    if (!mongoose.Types.ObjectId.isValid(owner)) {
      return { ok: false, status: 400, message: "Invalid owner filter" };
    }
    filter.userId = new mongoose.Types.ObjectId(owner);
  }

  if (status === "active") {
    filter.isActive = true;
  } else if (status === "inactive") {
    filter.isActive = false;
  }

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    const escaped = escapeRegex(trimmedSearch.slice(0, 80));
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { slug: { $regex: escaped, $options: "i" } },
    ];
  }

  await connectDB();

  const skip = (page - 1) * limit;
  const selectedOwnerId =
    includeOwners &&
    owner !== "all" &&
    owner !== "unassigned" &&
    mongoose.Types.ObjectId.isValid(owner)
      ? owner
      : null;

  const [projects, total, rawOwners, selectedOwnerDoc] = await Promise.all([
    Project.find(filter)
      .select("userId name description slug isActive createdAt updatedAt")
      .populate("userId", "name email role isActive")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Project.countDocuments(filter),
    includeOwners
      ? User.find()
          .select("name email role isActive")
          .sort({ name: 1 })
          .limit(MAX_OWNER_OPTIONS)
          .lean()
      : Promise.resolve(null),
    selectedOwnerId
      ? User.findById(selectedOwnerId)
          .select("name email role isActive")
          .lean()
      : Promise.resolve(null),
  ]);

  const projectIds = projects.map((project) => project._id);
  const monitorStatsMap = new Map<
    string,
    { total: number; operational: number; down: number; paused: number }
  >();

  if (projectIds.length > 0) {
    const statsAgg = await Monitor.aggregate<{
      _id: mongoose.Types.ObjectId;
      total: number;
      operational: number;
      down: number;
      paused: number;
    }>([
      { $match: { projectId: { $in: projectIds } } },
      {
        $group: {
          _id: "$projectId",
          total: { $sum: 1 },
          operational: {
            $sum: { $cond: [{ $eq: ["$status", "operational"] }, 1, 0] },
          },
          down: {
            $sum: { $cond: [{ $eq: ["$status", "down"] }, 1, 0] },
          },
          paused: {
            $sum: { $cond: [{ $eq: ["$status", "paused"] }, 1, 0] },
          },
        },
      },
    ]);

    for (const row of statsAgg) {
      monitorStatsMap.set(row._id.toString(), {
        total: row.total,
        operational: row.operational,
        down: row.down,
        paused: row.paused,
      });
    }
  }

  const ownersMap = new Map<string, AdminOwnerOption>();
  if (rawOwners) {
    for (const user of rawOwners) {
      const id = user._id.toString();
      ownersMap.set(id, {
        id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      });
    }
  }
  if (selectedOwnerDoc && !ownersMap.has(selectedOwnerDoc._id.toString())) {
    const id = selectedOwnerDoc._id.toString();
    ownersMap.set(id, {
      id,
      name: selectedOwnerDoc.name,
      email: selectedOwnerDoc.email,
      role: selectedOwnerDoc.role,
      isActive: selectedOwnerDoc.isActive,
    });
  }

  const serializedProjects: AdminProjectRow[] = projects.map((project) => {
    const populatedOwner =
      project.userId &&
      typeof project.userId === "object" &&
      "email" in project.userId
        ? (project.userId as unknown as PopulatedProjectOwnerDoc)
        : null;

    const ownerOption: AdminOwnerOption | null = populatedOwner
      ? {
          id: populatedOwner._id.toString(),
          name: populatedOwner.name,
          email: populatedOwner.email,
          role: populatedOwner.role,
          isActive: populatedOwner.isActive,
        }
      : null;

    if (includeOwners && ownerOption && !ownersMap.has(ownerOption.id)) {
      ownersMap.set(ownerOption.id, ownerOption);
    }

    const stats = monitorStatsMap.get(project._id.toString()) ?? {
      total: 0,
      operational: 0,
      down: 0,
      paused: 0,
    };

    return {
      id: project._id.toString(),
      name: project.name,
      description: project.description ?? "",
      slug: project.slug,
      isActive: project.isActive,
      createdAt: new Date(project.createdAt).toISOString(),
      updatedAt: project.updatedAt
        ? new Date(project.updatedAt).toISOString()
        : undefined,
      owner: ownerOption,
      monitors: stats,
    };
  });

  return {
    ok: true,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
    ...(includeOwners ? { owners: [...ownersMap.values()] } : {}),
    data: serializedProjects,
  };
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt?: string;
  projectCount: number;
  monitorCount: number;
}

export type AdminUsersQueryResult =
  | {
      ok: true;
      pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
      data: AdminUserRow[];
    }
  | { ok: false; status: 400; message: string };

/**
 * Loads paginated admin user rows with project and monitor usage counts.
 */
export async function getAdminUsersData({
  search = "",
  role = "all",
  status = "all",
  page = 1,
  limit = 20,
}: {
  search?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
} = {}): Promise<AdminUsersQueryResult> {
  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 50
  ) {
    return { ok: false, status: 400, message: "Invalid pagination parameters" };
  }

  if (!["all", "admin", "client"].includes(role)) {
    return { ok: false, status: 400, message: "Invalid role filter" };
  }

  if (!["all", "active", "disabled"].includes(status)) {
    return { ok: false, status: 400, message: "Invalid status filter" };
  }

  const filter: Record<string, unknown> = {};
  if (role !== "all") {
    filter.role = role;
  }
  if (status === "active") {
    filter.isActive = true;
  } else if (status === "disabled") {
    filter.isActive = false;
  }
  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    const escaped = escapeRegex(trimmedSearch.slice(0, 80));
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
    ];
  }

  await connectDB();

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email role isActive lastLoginAt createdAt updatedAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const userObjectIds = users.map(
    (user) => new mongoose.Types.ObjectId(user._id.toString()),
  );

  const projectCountByUser = new Map<string, number>();
  const monitorCountByUser = new Map<string, number>();

  if (userObjectIds.length > 0) {
    const projects = await Project.find({ userId: { $in: userObjectIds } })
      .select("_id userId")
      .lean();

    const projectOwnerMap = new Map<string, string>();
    const projectIds: mongoose.Types.ObjectId[] = [];

    for (const project of projects) {
      const ownerId = project.userId?.toString();
      if (!ownerId) continue;
      projectCountByUser.set(
        ownerId,
        (projectCountByUser.get(ownerId) ?? 0) + 1,
      );
      projectOwnerMap.set(project._id.toString(), ownerId);
      projectIds.push(project._id);
    }

    if (projectIds.length > 0) {
      const monitorAgg = await Monitor.aggregate<{
        _id: mongoose.Types.ObjectId;
        count: number;
      }>([
        { $match: { projectId: { $in: projectIds } } },
        { $group: { _id: "$projectId", count: { $sum: 1 } } },
      ]);

      for (const row of monitorAgg) {
        const ownerId = projectOwnerMap.get(row._id.toString());
        if (ownerId) {
          monitorCountByUser.set(
            ownerId,
            (monitorCountByUser.get(ownerId) ?? 0) + row.count,
          );
        }
      }
    }
  }

  return {
    ok: true,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
    data: users.map((user) => {
      const id = user._id.toString();
      return {
        id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt
          ? new Date(user.lastLoginAt).toISOString()
          : null,
        createdAt: new Date(user.createdAt).toISOString(),
        updatedAt: user.updatedAt
          ? new Date(user.updatedAt).toISOString()
          : undefined,
        projectCount: projectCountByUser.get(id) ?? 0,
        monitorCount: monitorCountByUser.get(id) ?? 0,
      };
    }),
  };
}
