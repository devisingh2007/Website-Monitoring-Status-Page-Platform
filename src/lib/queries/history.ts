import "server-only";
import mongoose from "mongoose";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { getAccessibleMonitorIds } from "@/lib/auth/scoping";
import connectDB from "@/lib/db";
import CheckResult from "@/models/CheckResult";
import Monitor from "@/models/Monitor";

export type CheckHistoryStatus = "success" | "failure";
export type CheckHistoryTimeRange = "24h" | "7d" | "30d" | "all";

const ALLOWED_HISTORY_LIMITS = new Set([10, 25, 50]);

function getSingleParam(
  value: string | string[] | undefined,
): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.length > 0) return value[0];
  return undefined;
}

export interface ParsedHistorySearchParams {
  page: number;
  limit: number;
  monitorId: string;
  status: "all" | CheckHistoryStatus;
  range: CheckHistoryTimeRange;
}

/**
 * Normalizes check history URL search params with safe defaults for SSR and pagination.
 */
export function parseHistorySearchParams(
  rawParams: Record<string, string | string[] | undefined>,
): ParsedHistorySearchParams {
  const rawPage = Number(getSingleParam(rawParams.page) || 1);
  const rawLimit = Number(getSingleParam(rawParams.limit) || 25);
  const rawMonitorId = getSingleParam(rawParams.monitorId)?.trim();
  const rawStatus = getSingleParam(rawParams.status);
  const rawRange = getSingleParam(rawParams.range);

  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = ALLOWED_HISTORY_LIMITS.has(rawLimit) ? rawLimit : 25;
  const monitorId =
    rawMonitorId &&
    rawMonitorId !== "all" &&
    mongoose.Types.ObjectId.isValid(rawMonitorId)
      ? rawMonitorId
      : "all";
  const status: "all" | CheckHistoryStatus =
    rawStatus === "success" || rawStatus === "failure" ? rawStatus : "all";
  const range: CheckHistoryTimeRange =
    rawRange === "24h" ||
    rawRange === "7d" ||
    rawRange === "30d" ||
    rawRange === "all"
      ? rawRange
      : "7d";

  return { page, limit, monitorId, status, range };
}

export interface HistoryMonitorOption {
  _id: string;
  name: string;
  url: string;
}

export interface HistoryCheckEntry {
  _id: string;
  status: CheckHistoryStatus;
  statusCode: number | null;
  responseTime: number | null;
  errorMessage: string;
  checkedAt: string;
  monitorId: HistoryMonitorOption | null;
}

export interface CheckHistoryPayload {
  data: HistoryCheckEntry[];
  monitors: HistoryMonitorOption[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    total: number;
    successes: number;
    failures: number;
    averageResponseTime: number | null;
  };
}

export type CheckHistoryQueryResult =
  | ({ ok: true; generatedAt: number } & CheckHistoryPayload)
  | {
      ok: false;
      status: 400 | 403 | 404;
      message: string;
      generatedAt: number;
    };

const RANGE_DURATIONS: Record<Exclude<CheckHistoryTimeRange, "all">, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

/**
 * Loads paginated check execution logs, summary stats, and monitor filter options.
 */
export async function getCheckHistoryData(
  user: AuthenticatedUser,
  {
    page = 1,
    limit = 25,
    monitorId = null,
    status = null,
    range = "7d",
  }: {
    page?: number;
    limit?: number;
    monitorId?: string | null;
    status?: string | null;
    range?: string | null;
  } = {},
): Promise<CheckHistoryQueryResult> {
  const effectiveRange = range || "7d";

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    return {
      ok: false,
      status: 400,
      message: "Invalid page or limit",
      generatedAt: Date.now(),
    };
  }

  if (
    monitorId &&
    monitorId !== "all" &&
    !mongoose.Types.ObjectId.isValid(monitorId)
  ) {
    return {
      ok: false,
      status: 400,
      message: "Invalid monitor ID",
      generatedAt: Date.now(),
    };
  }

  if (
    status &&
    status !== "all" &&
    status !== "success" &&
    status !== "failure"
  ) {
    return {
      ok: false,
      status: 400,
      message: "Invalid check status",
      generatedAt: Date.now(),
    };
  }

  if (
    effectiveRange !== "all" &&
    !Object.hasOwn(RANGE_DURATIONS, effectiveRange)
  ) {
    return {
      ok: false,
      status: 400,
      message: "Invalid time range",
      generatedAt: Date.now(),
    };
  }

  await connectDB();

  const filter: {
    monitorId?: mongoose.Types.ObjectId | { $in: mongoose.Types.ObjectId[] };
    status?: CheckHistoryStatus;
    checkedAt?: { $gte: Date };
  } = {};

  const accessibleMonitorIds = await getAccessibleMonitorIds(user);

  if (monitorId && monitorId !== "all") {
    const hasKnownAccess =
      accessibleMonitorIds !== null &&
      accessibleMonitorIds.some((id) => id.toString() === monitorId);

    if (!hasKnownAccess) {
      const exists = await Monitor.exists({ _id: monitorId });
      if (!exists) {
        return {
          ok: false,
          status: 404,
          message: "Monitor not found",
          generatedAt: Date.now(),
        };
      }
      if (accessibleMonitorIds !== null) {
        return {
          ok: false,
          status: 403,
          message:
            "Forbidden: You do not have access to this monitor's history",
          generatedAt: Date.now(),
        };
      }
    }
    filter.monitorId = new mongoose.Types.ObjectId(monitorId);
  } else if (accessibleMonitorIds !== null) {
    if (accessibleMonitorIds.length === 0) {
      return {
        ok: true,
        generatedAt: Date.now(),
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
      };
    }
    filter.monitorId = { $in: accessibleMonitorIds };
  }

  if (status && status !== "all") {
    filter.status = status as CheckHistoryStatus;
  }

  if (effectiveRange !== "all") {
    filter.checkedAt = {
      $gte: new Date(
        Date.now() -
          RANGE_DURATIONS[
            effectiveRange as Exclude<CheckHistoryTimeRange, "all">
          ],
      ),
    };
  }

  const monitorDropdownFilter =
    accessibleMonitorIds === null ? {} : { _id: { $in: accessibleMonitorIds } };

  const skip = (page - 1) * limit;
  const [checks, summaryRows, rawMonitors] = await Promise.all([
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

  const monitors: HistoryMonitorOption[] = rawMonitors.map((m) => ({
    _id: m._id.toString(),
    name: m.name,
    url: m.url,
  }));

  const monitorMap = new Map(monitors.map((m) => [m._id, m]));

  const data: HistoryCheckEntry[] = checks.map((check) => ({
    _id: check._id.toString(),
    status: check.status,
    statusCode: check.statusCode ?? null,
    responseTime: check.responseTime ?? null,
    errorMessage: check.errorMessage ?? "",
    checkedAt: new Date(check.checkedAt).toISOString(),
    monitorId: monitorMap.get(check.monitorId.toString()) ?? null,
  }));

  const summary = summaryRows[0] ?? {
    total: 0,
    successes: 0,
    failures: 0,
    averageResponseTime: null,
  };

  const total = summary.total;

  return {
    ok: true,
    generatedAt: Date.now(),
    data,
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
  };
}
