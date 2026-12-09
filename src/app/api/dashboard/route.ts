import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { getAccessibleMonitorIds } from "@/lib/auth/scoping";
import { Monitor, CheckResult, Incident } from "@/models";

interface HourlyTrendAggRow {
  _id: Date;
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
}

function buildHourlyTrend(now: Date, trendRows: HourlyTrendAggRow[]) {
  const hourlyMap = new Map(
    trendRows.map((item) => [new Date(item._id).getTime(), item]),
  );

  const currentHour = new Date(now);
  currentHour.setUTCMinutes(0, 0, 0);

  return Array.from({ length: 24 }, (_, index) => {
    const hour = new Date(currentHour);
    hour.setUTCHours(currentHour.getUTCHours() - (23 - index));

    const result = hourlyMap.get(hour.getTime());

    return {
      time: hour.toISOString(),
      totalChecks: result?.totalChecks ?? 0,
      successfulChecks: result?.successfulChecks ?? 0,
      failedChecks: result?.failedChecks ?? 0,
    };
  });
}

export async function GET() {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const accessibleMonitorIds = await getAccessibleMonitorIds(auth.user);

    if (accessibleMonitorIds !== null && accessibleMonitorIds.length === 0) {
      return NextResponse.json(
        {
          success: true,
          data: {
            summary: {
              totalMonitors: 0,
              operationalMonitors: 0,
              downMonitors: 0,
              pausedMonitors: 0,
              activeIncidents: 0,
            },
            uptime: {
              percentage: null,
              totalChecks: 0,
              successfulChecks: 0,
              failedChecks: 0,
              period: "24 hours",
            },
            uptimeTrend: buildHourlyTrend(now, []),
            recentIncidents: [],
            recentChecks: [],
          },
        },
        { status: 200 },
      );
    }

    const monitorScope =
      accessibleMonitorIds === null
        ? {}
        : { _id: { $in: accessibleMonitorIds } };
    const monitorRefScope =
      accessibleMonitorIds === null
        ? {}
        : { monitorId: { $in: accessibleMonitorIds } };

    const [
      totalMonitors,
      operationalMonitors,
      downMonitors,
      pausedMonitors,
      activeIncidents,
      recentIncidents,
      recentChecks,
      uptimeData,
      uptimeTrend,
    ] = await Promise.all([
      Monitor.countDocuments(monitorScope),
      Monitor.countDocuments({ ...monitorScope, status: "operational" }),
      Monitor.countDocuments({ ...monitorScope, status: "down" }),
      Monitor.countDocuments({ ...monitorScope, status: "paused" }),
      Incident.countDocuments({
        ...monitorRefScope,
        status: { $ne: "resolved" },
      }),
      Incident.find(monitorRefScope)
        .populate("monitorId", "name url type status")
        .sort({ startedAt: -1 })
        .limit(5)
        .lean(),
      CheckResult.find(monitorRefScope)
        .populate("monitorId", "name url type status")
        .sort({ checkedAt: -1 })
        .limit(5)
        .lean(),
      CheckResult.aggregate([
        {
          $match: {
            ...monitorRefScope,
            checkedAt: {
              $gte: last24Hours,
              $lte: now,
            },
          },
        },
        {
          $group: {
            _id: null,
            totalChecks: { $sum: 1 },
            successfulChecks: {
              $sum: {
                $cond: [{ $eq: ["$status", "success"] }, 1, 0],
              },
            },
          },
        },
      ]),
      CheckResult.aggregate<HourlyTrendAggRow>([
        {
          $match: {
            ...monitorRefScope,
            checkedAt: {
              $gte: last24Hours,
              $lte: now,
            },
          },
        },
        {
          $group: {
            _id: {
              $dateTrunc: {
                date: "$checkedAt",
                unit: "hour",
                timezone: "UTC",
              },
            },
            totalChecks: { $sum: 1 },
            successfulChecks: {
              $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
            },
            failedChecks: {
              $sum: { $cond: [{ $eq: ["$status", "failure"] }, 1, 0] },
            },
          },
        },
        {
          $sort: { _id: 1 },
        },
      ]),
    ]);

    const totalChecks = uptimeData[0]?.totalChecks ?? 0;
    const successfulChecks = uptimeData[0]?.successfulChecks ?? 0;
    const failedChecks = totalChecks - successfulChecks;
    const uptimePercentage =
      totalChecks > 0
        ? Number(((successfulChecks / totalChecks) * 100).toFixed(2))
        : null;

    return NextResponse.json(
      {
        success: true,
        data: {
          summary: {
            totalMonitors,
            operationalMonitors,
            downMonitors,
            pausedMonitors,
            activeIncidents,
          },
          uptime: {
            percentage: uptimePercentage,
            totalChecks,
            successfulChecks,
            failedChecks,
            period: "24 hours",
          },
          uptimeTrend: buildHourlyTrend(now, uptimeTrend),
          recentIncidents,
          recentChecks,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Dashboard API Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch dashboard data",
      },
      { status: 500 },
    );
  }
}
