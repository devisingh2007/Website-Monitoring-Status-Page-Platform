import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS, statusPageTag } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import CheckResult from "@/models/CheckResult";
import Incident from "@/models/Incident";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import Settings, { SETTINGS_ID } from "@/models/Settings";

export interface PublicStatusMonitorSummary {
  id: string;
  name: string;
  type: "website" | "api";
  status: "operational" | "down" | "paused";
  uptime24h: number | null;
  lastCheckedAt: string | null;
}

export interface PublicStatusIncidentSummary {
  id: string;
  monitorName: string;
  title: string;
  status: "investigating" | "identified" | "monitoring" | "resolved";
  severity: "minor" | "major" | "critical";
  startedAt: string;
  resolvedAt: string | null;
}

export interface PublicStatusPageData {
  name: string;
  description: string;
  slug: string;
  publicStatusNoIndex: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  overallStatus: "operational" | "degraded" | "outage" | "maintenance";
  monitors: PublicStatusMonitorSummary[];
  incidents: PublicStatusIncidentSummary[];
  updatedAt: string;
}

/**
 * Fetches read-only, non-sensitive telemetry for an opt-in public project status page.
 * Returns null if the project is missing, inactive, or does not have public status enabled.
 */
async function loadCachedStatusPage(
  slug: string,
): Promise<PublicStatusPageData | null> {
  "use cache";
  cacheLife("dashboardMetrics");
  cacheTag(CACHE_TAGS.statusPages, statusPageTag(slug));

  await connectDB();

  const [project, settings] = await Promise.all([
    Project.findOne({
      slug,
      isActive: true,
      publicStatusEnabled: true,
    })
      .select("name description slug publicStatusNoIndex updatedAt")
      .lean(),
    Settings.findById(SETTINGS_ID)
      .select("maintenanceMode maintenanceMessage")
      .lean(),
  ]);

  if (!project) {
    return null;
  }

  const monitors = await Monitor.find({
    projectId: project._id,
    enabled: true,
  })
    .select("_id name type status lastCheckedAt")
    .sort({ name: 1 })
    .lean();

  const monitorIds = monitors.map((m) => m._id);
  const monitorNameById = new Map(
    monitors.map((m) => [m._id.toString(), m.name]),
  );

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [uptimeStats, recentIncidents] =
    monitorIds.length > 0
      ? await Promise.all([
          CheckResult.aggregate<{
            _id: string;
            total: number;
            success: number;
          }>([
            {
              $match: {
                monitorId: { $in: monitorIds },
                checkedAt: { $gte: since24h },
              },
            },
            {
              $group: {
                _id: { $toString: "$monitorId" },
                total: { $sum: 1 },
                success: {
                  $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
                },
              },
            },
          ]),
          Incident.find({
            monitorId: { $in: monitorIds },
            $or: [
              { status: { $ne: "resolved" } },
              { startedAt: { $gte: since7d } },
            ],
          })
            .select("_id monitorId title status severity startedAt resolvedAt")
            .sort({ startedAt: -1 })
            .limit(10)
            .lean(),
        ])
      : [[], []];

  const uptimeMap = new Map(uptimeStats.map((item) => [item._id, item]));

  const serializedMonitors: PublicStatusMonitorSummary[] = monitors.map((m) => {
    const stat = uptimeMap.get(m._id.toString());
    const uptime24h =
      stat && stat.total > 0
        ? Number(((stat.success / stat.total) * 100).toFixed(2))
        : null;

    return {
      id: m._id.toString(),
      name: m.name,
      type: m.type,
      status: m.status,
      uptime24h,
      lastCheckedAt: m.lastCheckedAt
        ? new Date(m.lastCheckedAt).toISOString()
        : null,
    };
  });

  const downCount = serializedMonitors.filter(
    (m) => m.status === "down",
  ).length;
  const overallStatus = settings?.maintenanceMode
    ? "maintenance"
    : downCount === 0
      ? "operational"
      : downCount === serializedMonitors.length
        ? "outage"
        : "degraded";

  const serializedIncidents: PublicStatusIncidentSummary[] =
    recentIncidents.map((inc) => ({
      id: inc._id.toString(),
      monitorName: monitorNameById.get(inc.monitorId.toString()) ?? "Service",
      title: inc.title,
      status: inc.status,
      severity: inc.severity,
      startedAt: new Date(inc.startedAt).toISOString(),
      resolvedAt: inc.resolvedAt
        ? new Date(inc.resolvedAt).toISOString()
        : null,
    }));

  return {
    name: project.name,
    description: project.description ?? "",
    slug: project.slug,
    publicStatusNoIndex: project.publicStatusNoIndex ?? true,
    maintenanceMode: Boolean(settings?.maintenanceMode),
    maintenanceMessage: settings?.maintenanceMessage ?? "",
    overallStatus,
    monitors: serializedMonitors,
    incidents: serializedIncidents,
    updatedAt: new Date(project.updatedAt).toISOString(),
  };
}

export async function getPublicStatusPageBySlug(
  rawSlug: string,
): Promise<PublicStatusPageData | null> {
  const slug = rawSlug.trim().toLowerCase();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return null;
  }

  return loadCachedStatusPage(slug);
}
