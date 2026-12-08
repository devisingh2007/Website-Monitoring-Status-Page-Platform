import mongoose, { type Types } from "mongoose";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { Monitor, Project } from "@/models";

export function getProjectScopeFilter(
  user: AuthenticatedUser,
): { userId?: Types.ObjectId } {
  if (user.role === "admin") {
    return {};
  }

  return { userId: new mongoose.Types.ObjectId(user.id) };
}

export async function getAccessibleProjectIds(
  user: AuthenticatedUser,
): Promise<Types.ObjectId[] | null> {
  if (user.role === "admin") {
    return null;
  }

  const projects = await Project.find({
    userId: new mongoose.Types.ObjectId(user.id),
  })
    .select("_id")
    .lean();

  return projects.map((project) => project._id);
}

export async function getAccessibleMonitorIds(
  user: AuthenticatedUser,
): Promise<Types.ObjectId[] | null> {
  const projectIds = await getAccessibleProjectIds(user);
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

export async function canAccessProjectById(
  user: AuthenticatedUser,
  projectId: Types.ObjectId | string,
): Promise<boolean> {
  if (user.role === "admin") {
    return true;
  }

  if (!mongoose.Types.ObjectId.isValid(projectId.toString())) {
    return false;
  }

  const owned = await Project.exists({
    _id: projectId,
    userId: new mongoose.Types.ObjectId(user.id),
  });

  return Boolean(owned);
}
