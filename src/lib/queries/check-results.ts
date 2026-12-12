import "server-only";
import mongoose from "mongoose";
import type {
  CheckHistoryPagination,
  MonitorCheckResult,
} from "@/components/monitors/CheckHistory";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { checkMonitorAccess } from "@/lib/auth/scoping";
import connectDB from "@/lib/db";
import CheckResult from "@/models/CheckResult";

const RANGE_HOURS: Record<string, number> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
};

export type MonitorCheckResultsQuery =
  | {
      ok: true;
      data: MonitorCheckResult[];
      pagination: CheckHistoryPagination;
    }
  | {
      ok: false;
      status: 400 | 403 | 404;
      message: string;
    };

/**
 * Loads paginated check results for a single monitor with ownership verification.
 */
export async function getMonitorCheckResults(
  user: AuthenticatedUser,
  {
    monitorId,
    page = 1,
    limit = 10,
    range = null,
    skipAccessCheck = false,
  }: {
    monitorId: string | null;
    page?: number;
    limit?: number;
    range?: string | null;
    skipAccessCheck?: boolean;
  },
): Promise<MonitorCheckResultsQuery> {
  if (!monitorId || !mongoose.Types.ObjectId.isValid(monitorId)) {
    return { ok: false, status: 400, message: "A valid monitorId is required" };
  }

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    return { ok: false, status: 400, message: "Invalid page or limit" };
  }

  if (range && !Object.hasOwn(RANGE_HOURS, range)) {
    return { ok: false, status: 400, message: "Invalid range" };
  }

  await connectDB();

  if (!skipAccessCheck) {
    const access = await checkMonitorAccess(user, monitorId);
    if (!access.exists) {
      return { ok: false, status: 404, message: "Monitor not found" };
    }
    if (!access.allowed) {
      return {
        ok: false,
        status: 403,
        message:
          "Forbidden: You do not have access to this monitor's check results",
      };
    }
  }

  const filter: {
    monitorId: mongoose.Types.ObjectId;
    checkedAt?: { $gte: Date };
  } = { monitorId: new mongoose.Types.ObjectId(monitorId) };

  if (range) {
    filter.checkedAt = {
      $gte: new Date(Date.now() - RANGE_HOURS[range] * 60 * 60 * 1000),
    };
  }

  const skip = (page - 1) * limit;

  const [rawResults, total] = await Promise.all([
    CheckResult.find(filter)
      .select("monitorId status statusCode responseTime errorMessage checkedAt")
      .sort({ checkedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CheckResult.countDocuments(filter),
  ]);

  const data: MonitorCheckResult[] = rawResults.map((item) => ({
    _id: item._id.toString(),
    monitorId: item.monitorId.toString(),
    status: item.status,
    statusCode: item.statusCode ?? null,
    responseTime: item.responseTime ?? null,
    errorMessage: item.errorMessage ?? "",
    checkedAt: new Date(item.checkedAt).toISOString(),
  }));

  return {
    ok: true,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
    data,
  };
}
