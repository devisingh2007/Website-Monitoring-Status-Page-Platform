"use server";

import mongoose from "mongoose";
import { requirePageUser } from "@/lib/auth/guards";
import { canAccessProjectById } from "@/lib/auth/scoping";
import {
  CACHE_TAGS,
  monitorTag,
  updateCacheTags,
  userDashboardTag,
  userMonitorsTag,
} from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import Monitor from "@/models/Monitor";

export type ToggleMonitorResult =
  | { ok: true; enabled: boolean; status: "operational" | "paused" }
  | { ok: false; message: string };

/**
 * Toggles a monitor's enabled/paused state and updates tagged caches immediately.
 */
export async function toggleMonitorEnabledAction(
  monitorId: string,
  nextEnabled: boolean,
): Promise<ToggleMonitorResult> {
  const user = await requirePageUser("client");

  if (!mongoose.Types.ObjectId.isValid(monitorId)) {
    return { ok: false, message: "Invalid monitor ID" };
  }

  await connectDB();

  const monitor = await Monitor.findById(monitorId);
  if (!monitor) {
    return { ok: false, message: "Monitor not found" };
  }

  const hasAccess = await canAccessProjectById(user, monitor.projectId);
  if (!hasAccess) {
    return {
      ok: false,
      message: "Forbidden: You do not have permission to edit this monitor",
    };
  }

  const nextStatus: "operational" | "paused" = nextEnabled
    ? "operational"
    : "paused";

  monitor.enabled = nextEnabled;
  monitor.status = nextStatus;

  if (nextEnabled) {
    monitor.failureCount = 0;
    monitor.nextCheckAt = new Date();
  } else {
    monitor.lockedUntil = null;
  }

  await monitor.save();

  updateCacheTags([
    monitorTag(monitorId),
    CACHE_TAGS.monitors,
    userMonitorsTag(user.id),
    CACHE_TAGS.dashboard,
    userDashboardTag(user.id),
    CACHE_TAGS.analytics,
    CACHE_TAGS.adminOverview,
  ]);

  return {
    ok: true,
    enabled: nextEnabled,
    status: nextStatus,
  };
}
