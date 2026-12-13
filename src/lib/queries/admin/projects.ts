import "server-only";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import User from "@/models/User";
import {
  escapeRegex,
  isPopulatedProjectOwnerDoc,
} from "@/lib/queries/admin/shared";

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
    const populatedOwner = isPopulatedProjectOwnerDoc(project.userId)
      ? project.userId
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
