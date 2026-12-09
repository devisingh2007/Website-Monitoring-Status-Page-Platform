import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import {
  CheckResult,
  CronLock,
  Incident,
  Monitor,
  Project,
  Settings,
  User,
} from "@/models";
import { SETTINGS_ID } from "@/models/Settings";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      adminCount,
      clientCount,
      activeUsers,
      disabledUsers,
      totalProjects,
      activeProjects,
      unassignedProjects,
      totalMonitors,
      operationalMonitors,
      downMonitors,
      pausedMonitors,
      totalIncidents,
      openIncidents,
      checksAgg,
      cronLock,
      settings,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ role: "client" }),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
      Project.countDocuments(),
      Project.countDocuments({ isActive: true }),
      Project.countDocuments({ userId: null }),
      Monitor.countDocuments(),
      Monitor.countDocuments({ status: "operational" }),
      Monitor.countDocuments({ status: "down" }),
      Monitor.countDocuments({ status: "paused" }),
      Incident.countDocuments(),
      Incident.countDocuments({ status: { $ne: "resolved" } }),
      CheckResult.aggregate<{
        totalChecks: number;
        successfulChecks: number;
      }>([
        {
          $match: {
            checkedAt: { $gte: last24Hours, $lte: now },
          },
        },
        {
          $group: {
            _id: null,
            totalChecks: { $sum: 1 },
            successfulChecks: {
              $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
            },
          },
        },
      ]),
      CronLock.findById("monitor-check")
        .select("expiresAt updatedAt")
        .lean(),
      Settings.findById(SETTINGS_ID)
        .select("workspaceName maintenanceMode maintenanceMessage")
        .lean(),
      User.find()
        .select("name email role isActive lastLoginAt createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const totalChecks = checksAgg[0]?.totalChecks ?? 0;
    const successfulChecks = checksAgg[0]?.successfulChecks ?? 0;
    const uptimePercentage =
      totalChecks > 0
        ? Number(((successfulChecks / totalChecks) * 100).toFixed(2))
        : null;

    return NextResponse.json(
      {
        success: true,
        data: {
          users: {
            total: totalUsers,
            admins: adminCount,
            clients: clientCount,
            active: activeUsers,
            disabled: disabledUsers,
          },
          projects: {
            total: totalProjects,
            active: activeProjects,
            unassigned: unassignedProjects,
          },
          monitors: {
            total: totalMonitors,
            operational: operationalMonitors,
            down: downMonitors,
            paused: pausedMonitors,
          },
          incidents: {
            total: totalIncidents,
            open: openIncidents,
          },
          checksLast24h: {
            totalChecks,
            successfulChecks,
            failedChecks: totalChecks - successfulChecks,
            uptimePercentage,
          },
          system: {
            cronConfigured: Boolean(process.env.CRON_SECRET?.trim()),
            cronLockActive: Boolean(cronLock && cronLock.expiresAt > now),
            cronLockExpiresAt: cronLock?.expiresAt ?? null,
            workspaceName: settings?.workspaceName ?? "ArgusSiteSentinel",
            maintenanceMode: settings?.maintenanceMode ?? false,
            maintenanceMessage: settings?.maintenanceMessage ?? "",
          },
          recentUsers: recentUsers.map((user) => ({
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            lastLoginAt: user.lastLoginAt,
            createdAt: user.createdAt,
          })),
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("GET /api/admin/overview Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load admin overview" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
