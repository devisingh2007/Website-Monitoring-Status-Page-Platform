import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import mongoose from "mongoose";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { canAccessProject } from "@/lib/auth/scoping";
import { CACHE_TAGS, userMonitorsTag } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import type { UserRole } from "@/models/User";

export interface SerializedMonitorProject {
  _id: string;
  name: string;
  slug: string;
  isActive?: boolean;
}

export interface SerializedMonitorItem {
  _id: string;
  projectId: SerializedMonitorProject | string;
  name: string;
  url: string;
  type: "website" | "api";
  interval: number;
  timeout: number;
  expectedStatusCodes: number[];
  status: "operational" | "down" | "paused";
  enabled: boolean;
  failureCount: number;
  nextCheckAt: string;
  lastCheckedAt: string | null;
  lastResponseTime: number | null;
  createdAt: string;
  updatedAt: string;
}

export type MonitorDetailsResult =
  | { ok: true; data: SerializedMonitorItem }
  | { ok: false; status: 400 | 403 | 404; message: string };

interface PopulatedProjectField {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  isActive?: boolean;
  userId?: mongoose.Types.ObjectId | null;
}

interface RawMonitorDoc {
  _id: mongoose.Types.ObjectId;
  projectId: PopulatedProjectField | mongoose.Types.ObjectId;
  name: string;
  url: string;
  type: "website" | "api";
  interval: number;
  timeout: number;
  expectedStatusCodes?: number[];
  status: "operational" | "down" | "paused";
  enabled: boolean;
  failureCount: number;
  nextCheckAt: Date;
  lastCheckedAt?: Date | null;
  lastResponseTime?: number | null;
  createdAt: Date;
  updatedAt: Date;
}

function serializeMonitor(
  monitor: RawMonitorDoc,
  includeIsActive = false,
): SerializedMonitorItem {
  const populatedProject =
    monitor.projectId &&
    typeof monitor.projectId === "object" &&
    "name" in monitor.projectId
      ? monitor.projectId
      : null;

  return {
    _id: monitor._id.toString(),
    projectId: populatedProject
      ? {
          _id: populatedProject._id.toString(),
          name: populatedProject.name,
          slug: populatedProject.slug,
          ...(includeIsActive
            ? { isActive: Boolean(populatedProject.isActive) }
            : {}),
        }
      : monitor.projectId.toString(),
    name: monitor.name,
    url: monitor.url,
    type: monitor.type,
    interval: monitor.interval,
    timeout: monitor.timeout,
    expectedStatusCodes: [...(monitor.expectedStatusCodes ?? [])],
    status: monitor.status,
    enabled: monitor.enabled,
    failureCount: monitor.failureCount,
    nextCheckAt: new Date(monitor.nextCheckAt).toISOString(),
    lastCheckedAt: monitor.lastCheckedAt
      ? new Date(monitor.lastCheckedAt).toISOString()
      : null,
    lastResponseTime: monitor.lastResponseTime ?? null,
    createdAt: new Date(monitor.createdAt).toISOString(),
    updatedAt: new Date(monitor.updatedAt).toISOString(),
  };
}

export const DEFAULT_MONITORS_LIMIT = 12;
export const MAX_MONITORS_LIMIT = 100;

export interface MonitorsListPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedMonitorsResult {
  data: SerializedMonitorItem[];
  pagination: MonitorsListPagination;
}

export interface MonitorsListOptions {
  page?: number;
  limit?: number;
  search?: string | null;
  status?: "all" | "operational" | "down" | "paused" | string | null;
  type?: "all" | "website" | "api" | string | null;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeMonitorListParams(options?: MonitorsListOptions) {
  const parsedPage = Number(options?.page);
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : 1;

  const parsedLimit = Number(options?.limit);
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1
      ? Math.min(Math.floor(parsedLimit), MAX_MONITORS_LIMIT)
      : DEFAULT_MONITORS_LIMIT;

  const search = options?.search?.trim()
    ? options.search.trim().slice(0, 100)
    : "";
  const status =
    options?.status === "operational" ||
    options?.status === "down" ||
    options?.status === "paused"
      ? options.status
      : "all";
  const type =
    options?.type === "website" || options?.type === "api"
      ? options.type
      : "all";

  return { page, limit, search, status, type };
}

async function getCachedMonitorsList(
  userId: string,
  role: UserRole,
  page: number,
  limit: number,
  search: string,
  status: string,
  type: string,
): Promise<PaginatedMonitorsResult> {
  "use cache";
  cacheLife("workspaceData");
  cacheTag(
    CACHE_TAGS.monitors,
    userMonitorsTag(userId),
    `${userMonitorsTag(userId)}:p${page}:l${limit}`,
  );

  await connectDB();

  const filter: Record<string, unknown> = {};
  if (role !== "admin") {
    const projects = await Project.find({
      userId: new mongoose.Types.ObjectId(userId),
    })
      .select("_id")
      .lean();

    if (projects.length === 0) {
      return {
        data: [],
        pagination: {
          page: 1,
          limit,
          total: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      };
    }

    filter.projectId = { $in: projects.map((project) => project._id) };
  }

  if (status !== "all") {
    filter.status = status;
  }
  if (type !== "all") {
    filter.type = type;
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: regex }, { url: regex }];
  }

  const total = await Monitor.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const skip = (safePage - 1) * limit;

  const monitors = await Monitor.find(filter)
    .select(
      "projectId name url type interval timeout expectedStatusCodes status enabled failureCount nextCheckAt lastCheckedAt lastResponseTime createdAt updatedAt",
    )
    .populate("projectId", "name slug")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean<RawMonitorDoc[]>();

  return {
    data: monitors.map((monitor) => serializeMonitor(monitor, false)),
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
    },
  };
}

/**
 * Loads paginated monitors accessible to the authenticated user with project metadata.
 */
export async function getMonitorsList(
  user: AuthenticatedUser,
  options?: MonitorsListOptions,
): Promise<PaginatedMonitorsResult> {
  const { page, limit, search, status, type } =
    normalizeMonitorListParams(options);
  return getCachedMonitorsList(
    user.id,
    user.role,
    page,
    limit,
    search,
    status,
    type,
  );
}

/**
 * Loads a single monitor by ID with authorization verification.
 */
export async function getMonitorDetails(
  user: AuthenticatedUser,
  monitorId: string,
): Promise<MonitorDetailsResult> {
  if (!mongoose.Types.ObjectId.isValid(monitorId)) {
    return { ok: false, status: 400, message: "Invalid monitor ID" };
  }

  await connectDB();

  const monitor = await Monitor.findById(monitorId)
    .populate("projectId", "name slug isActive userId")
    .lean<RawMonitorDoc | null>();

  if (!monitor) {
    return { ok: false, status: 404, message: "Monitor not found" };
  }

  const populatedProject =
    monitor.projectId &&
    typeof monitor.projectId === "object" &&
    "name" in monitor.projectId
      ? monitor.projectId
      : null;

  const hasAccess =
    user.role === "admin" ||
    (populatedProject ? canAccessProject(user, populatedProject) : false);

  if (!hasAccess) {
    return {
      ok: false,
      status: 403,
      message: "Forbidden: You do not have access to this monitor",
    };
  }

  return {
    ok: true,
    data: serializeMonitor(monitor, true),
  };
}
