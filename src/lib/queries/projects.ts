import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import mongoose from "mongoose";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { canAccessProject } from "@/lib/auth/scoping";
import { CACHE_TAGS, userProjectsTag } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import type { UserRole } from "@/models/User";
import type { Project as ProjectType, ProjectMonitor } from "@/types/project";

export interface SerializedProject extends ProjectType {
  userId?: string;
}

export interface SerializedProjectMonitor extends ProjectMonitor {
  expectedStatusCodes: number[];
  nextCheckAt: string;
  updatedAt: string;
}

export type ProjectDetailsResult =
  | {
      ok: true;
      data: {
        project: SerializedProject;
        monitors: SerializedProjectMonitor[];
        stats: {
          total: number;
          operational: number;
          down: number;
          paused: number;
        };
      };
    }
  | {
      ok: false;
      status: 400 | 403 | 404;
      message: string;
    };

function serializeProject(project: {
  _id: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId | null;
  name: string;
  description?: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): SerializedProject {
  return {
    _id: project._id.toString(),
    userId: project.userId ? project.userId.toString() : undefined,
    name: project.name,
    description: project.description ?? "",
    slug: project.slug,
    isActive: project.isActive,
    createdAt: new Date(project.createdAt).toISOString(),
    updatedAt: new Date(project.updatedAt).toISOString(),
  };
}

async function getCachedProjectsList(
  userId: string,
  role: UserRole,
): Promise<SerializedProject[]> {
  "use cache";
  cacheLife("workspaceData");
  cacheTag(CACHE_TAGS.projects, userProjectsTag(userId));

  await connectDB();

  const scopeFilter =
    role === "admin" ? {} : { userId: new mongoose.Types.ObjectId(userId) };

  const projects = await Project.find(scopeFilter)
    .select("userId name description slug isActive createdAt updatedAt")
    .sort({ createdAt: -1 })
    .lean();

  return projects.map((project) => serializeProject(project));
}

/**
 * Loads projects scoped to the authenticated user.
 */
export async function getProjectsList(
  user: AuthenticatedUser,
): Promise<SerializedProject[]> {
  return getCachedProjectsList(user.id, user.role);
}

/**
 * Loads a single project, its monitors, and status counts with access enforcement.
 */
export async function getProjectDetails(
  user: AuthenticatedUser,
  projectId: string,
): Promise<ProjectDetailsResult> {
  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { ok: false, status: 400, message: "Invalid project ID" };
  }

  await connectDB();

  const project = await Project.findById(projectId).lean();
  if (!project) {
    return { ok: false, status: 404, message: "Project not found" };
  }

  if (!canAccessProject(user, project)) {
    return {
      ok: false,
      status: 403,
      message: "Forbidden: You do not have access to this project",
    };
  }

  const rawMonitors = await Monitor.find({ projectId })
    .select(
      "projectId name url type interval timeout expectedStatusCodes status enabled failureCount nextCheckAt lastCheckedAt lastResponseTime createdAt updatedAt",
    )
    .sort({ createdAt: -1 })
    .lean();

  let operational = 0;
  let down = 0;
  let paused = 0;

  const monitors: SerializedProjectMonitor[] = rawMonitors.map((monitor) => {
    if (monitor.status === "operational") operational += 1;
    else if (monitor.status === "down") down += 1;
    else if (monitor.status === "paused") paused += 1;

    return {
      _id: monitor._id.toString(),
      projectId: monitor.projectId.toString(),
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
  });

  return {
    ok: true,
    data: {
      project: serializeProject(project),
      monitors,
      stats: {
        total: monitors.length,
        operational,
        down,
        paused,
      },
    },
  };
}
