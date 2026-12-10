import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireAuth } from "@/lib/auth/guards";
import { getAccessibleMonitorIds } from "@/lib/auth/scoping";
import CheckResult from "@/models/CheckResult";
import Monitor from "@/models/Monitor";

type CheckStatus = "success" | "failure";
type TimeRange = "24h" | "7d" | "30d" | "all";

const rangeDurations: Record<Exclude<TimeRange, "all">, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") || 1);
    const limit = Number(searchParams.get("limit") || 25);
    const monitorId = searchParams.get("monitorId");
    const status = searchParams.get("status");
    const range = searchParams.get("range") || "7d";

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid page or limit" },
        { status: 400 }
      );
    }

    if (monitorId && !mongoose.Types.ObjectId.isValid(monitorId)) {
      return NextResponse.json(
        { success: false, message: "Invalid monitor ID" },
        { status: 400 }
      );
    }

    if (status && status !== "success" && status !== "failure") {
      return NextResponse.json(
        { success: false, message: "Invalid check status" },
        { status: 400 }
      );
    }

    if (range !== "all" && !Object.hasOwn(rangeDurations, range)) {
      return NextResponse.json(
        { success: false, message: "Invalid time range" },
        { status: 400 }
      );
    }

    const filter: {
      monitorId?: mongoose.Types.ObjectId | { $in: mongoose.Types.ObjectId[] };
      status?: CheckStatus;
      checkedAt?: { $gte: Date };
    } = {};

    const accessibleMonitorIds = await getAccessibleMonitorIds(auth.user);

    if (monitorId) {
      const hasKnownAccess =
        accessibleMonitorIds !== null &&
        accessibleMonitorIds.some((id) => id.toString() === monitorId);

      if (!hasKnownAccess) {
        const exists = await Monitor.exists({ _id: monitorId });
        if (!exists) {
          return NextResponse.json(
            { success: false, message: "Monitor not found" },
            { status: 404 },
          );
        }
        if (accessibleMonitorIds !== null) {
          return NextResponse.json(
            {
              success: false,
              message: "Forbidden: You do not have access to this monitor's history",
            },
            { status: 403 },
          );
        }
      }
      filter.monitorId = new mongoose.Types.ObjectId(monitorId);
    } else if (accessibleMonitorIds !== null) {
      if (accessibleMonitorIds.length === 0) {
        return NextResponse.json({
          success: true,
          data: [],
          monitors: [],
          pagination: {
            page,
            limit,
            total: 0,
            totalPages: 0,
          },
          summary: {
            total: 0,
            successes: 0,
            failures: 0,
            averageResponseTime: null,
          },
        });
      }
      filter.monitorId = { $in: accessibleMonitorIds };
    }

    if (status) filter.status = status as CheckStatus;
    if (range !== "all") {
      filter.checkedAt = {
        $gte: new Date(Date.now() - rangeDurations[range as Exclude<TimeRange, "all">]),
      };
    }

    const monitorDropdownFilter =
      accessibleMonitorIds === null
        ? {}
        : { _id: { $in: accessibleMonitorIds } };

    const skip = (page - 1) * limit;
    const [checks, summaryRows, monitors] = await Promise.all([
      CheckResult.find(filter)
        .select("monitorId status statusCode responseTime errorMessage checkedAt")
        .sort({ checkedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      CheckResult.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            successes: {
              $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] },
            },
            failures: {
              $sum: { $cond: [{ $eq: ["$status", "failure"] }, 1, 0] },
            },
            averageResponseTime: { $avg: "$responseTime" },
          },
        },
      ]),
      Monitor.find(monitorDropdownFilter, { name: 1, url: 1 })
        .sort({ name: 1 })
        .lean(),
    ]);

    const monitorMap = new Map(
      monitors.map((m) => [m._id.toString(), { _id: m._id, name: m.name, url: m.url }]),
    );

    const populatedChecks = checks.map((check) => ({
      ...check,
      monitorId: monitorMap.get(check.monitorId.toString()) ?? null,
    }));

    const summary = summaryRows[0] ?? {
      total: 0,
      successes: 0,
      failures: 0,
      averageResponseTime: null,
    };

    const total = summary.total;

    return NextResponse.json({
      success: true,
      data: populatedChecks,
      monitors,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        total: summary.total,
        successes: summary.successes,
        failures: summary.failures,
        averageResponseTime: summary.averageResponseTime,
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Check History Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch check history" },
      { status: 500 }
    );
  }
}