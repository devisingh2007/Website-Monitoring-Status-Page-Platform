import "server-only";
import { revalidateTag, updateTag } from "next/cache";

export const CACHE_TAGS = {
  adminSetup: "admin-setup",
  workspaceSettings: "workspace-settings",
  adminOverview: "admin-overview",
  users: "users",
  projects: "projects",
  monitors: "monitors",
  incidents: "incidents",
  dashboard: "dashboard",
  analytics: "analytics",
  monitorAnalytics: "monitor-analytics",
  statusPages: "status-pages",
} as const;

export function statusPageTag(slug: string): string {
  return `status-page-${slug}`;
}

export function monitorTag(monitorId: string): string {
  return `monitor-${monitorId}`;
}

export function userProjectsTag(userId: string): string {
  return `projects-user-${userId}`;
}

export function userMonitorsTag(userId: string): string {
  return `monitors-user-${userId}`;
}

export function userDashboardTag(userId: string): string {
  return `dashboard-user-${userId}`;
}

export function userIncidentsTag(userId: string): string {
  return `incidents-user-${userId}`;
}

/**
 * Invalidates cache tags immediately from Route Handlers using `{ expire: 0 }` or `"max"`.
 */
export function revalidateCacheTags(
  tags: readonly string[],
  profile: "max" | { expire: number } = { expire: 0 },
): void {
  for (const tag of tags) {
    revalidateTag(tag, profile);
  }
}

/**
 * Performs blocking read-your-own-writes cache invalidation inside Server Actions.
 */
export function updateCacheTags(tags: readonly string[]): void {
  for (const tag of tags) {
    updateTag(tag);
  }
}
