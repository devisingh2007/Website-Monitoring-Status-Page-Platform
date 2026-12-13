import "server-only";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import User from "@/models/User";
import {
  escapeRegex,
  isPopulatedAdminMonitorProject,
} from "@/lib/queries/admin/shared";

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
    const project = isPopulatedAdminMonitorProject(monitor.projectId)
      ? monitor.projectId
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
      const project = isPopulatedAdminMonitorProject(monitor.projectId)
        ? monitor.projectId
        : null;

      const owner = project?.userId
        ? (ownerMap.get(project.userId.toString()) ?? null)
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
