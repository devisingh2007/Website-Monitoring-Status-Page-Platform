import "server-only";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import User from "@/models/User";
import { escapeRegex } from "@/lib/queries/admin/shared";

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
