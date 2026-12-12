import "server-only";
import { cache } from "react";
import mongoose, { type Types } from "mongoose";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import type { UserRole } from "@/models/User";

export function getProjectScopeFilter(
  user: AuthenticatedUser,
): { userId?: Types.ObjectId } {
  if (user.role === "admin") {
    return {};
  }

  return { userId: new mongoose.Types.ObjectId(user.id) };
}

const getAccessibleProjectIdsCached = cache(
  async (userId: string, role: UserRole): Promise<Types.ObjectId[] | null> => {
    if (role === "admin") {
      return null;
    }

    const projects = await Project.find({
      userId: new mongoose.Types.ObjectId(userId),
    })
      .select("_id")
      .lean();

    return projects.map((project) => project._id);
  },
);

export async function getAccessibleProjectIds(
  user: AuthenticatedUser,
): Promise<Types.ObjectId[] | null> {
  return getAccessibleProjectIdsCached(user.id, user.role);
}

const getAccessibleMonitorIdsCached = cache(
  async (userId: string, role: UserRole): Promise<Types.ObjectId[] | null> => {
    const projectIds = await getAccessibleProjectIdsCached(userId, role);
    if (projectIds === null) {
      return null;
    }

    if (projectIds.length === 0) {
      return [];
    }

    const monitors = await Monitor.find({
      projectId: { $in: projectIds },
    })
      .select("_id")
      .lean();

    return monitors.map((monitor) => monitor._id);
  },
);

export async function getAccessibleMonitorIds(
  user: AuthenticatedUser,
): Promise<Types.ObjectId[] | null> {
  return getAccessibleMonitorIdsCached(user.id, user.role);
}

export function canAccessProject(
  user: AuthenticatedUser,
  project: { userId?: Types.ObjectId | string | null },
): boolean {
  if (user.role === "admin") {
    return true;
  }

  return Boolean(project.userId && project.userId.toString() === user.id);
}

const canAccessProjectByIdCached = cache(
  async (
    userId: string,
    role: UserRole,
    projectId: string,
  ): Promise<boolean> => {
    if (role === "admin") {
      return true;
    }

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return false;
    }

    const owned = await Project.exists({
      _id: projectId,
      userId: new mongoose.Types.ObjectId(userId),
    });

    return Boolean(owned);
  },
);

export async function canAccessProjectById(
  user: AuthenticatedUser,
  projectId: Types.ObjectId | string,
): Promise<boolean> {
  return canAccessProjectByIdCached(user.id, user.role, projectId.toString());
}

export async function checkMonitorAccess(
  user: AuthenticatedUser,
  monitorId: Types.ObjectId | string,
): Promise<{ exists: false } | { exists: true; allowed: boolean }> {
  if (!mongoose.Types.ObjectId.isValid(monitorId.toString())) {
    return { exists: false };
  }

  const monitor = await Monitor.findById(monitorId).select("projectId").lean();
  if (!monitor) {
    return { exists: false };
  }

  if (user.role === "admin") {
    return { exists: true, allowed: true };
  }

  const allowed = await canAccessProjectById(user, monitor.projectId);
  return { exists: true, allowed };
}
