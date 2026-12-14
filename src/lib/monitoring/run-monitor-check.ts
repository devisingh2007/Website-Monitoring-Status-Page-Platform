import "server-only";
import mongoose from "mongoose";
import connectDB from "../db";
import CheckResult from "@/models/CheckResult";
import Monitor from "@/models/Monitor";
import { performHealthCheck } from "./health-check";
import { manageMonitorIncident } from "./incident-manager";

const MONITOR_LOCK_BUFFER_MS = 30_000;
const MIN_MONITOR_LOCK_MS = 60_000;

export class MonitorCheckError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "MonitorCheckError";
    this.statusCode = statusCode;
  }
}

export interface RunMonitorCheckOptions {
  timeoutOverrideMs?: number;
  startedAt?: Date;
}

export async function runMonitorCheck(
  monitorId: string,
  options?: RunMonitorCheckOptions,
) {
  await connectDB();

  if (!mongoose.Types.ObjectId.isValid(monitorId)) {
    throw new MonitorCheckError("Invalid monitor ID", 400);
  }

  const now = new Date();
  const lockExpiry = new Date(now.getTime() + MIN_MONITOR_LOCK_MS);

  // Atomic per-monitor lock to prevent overlapping cron and manual checks
  const monitor = await Monitor.findOneAndUpdate(
    {
      _id: monitorId,
      enabled: true,
      $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
    },
    {
      $set: { lockedUntil: lockExpiry },
    },
    { new: true },
  )
    .select("name url timeout expectedStatusCodes failureCount status interval")
    .lean();

  if (!monitor) {
    const existing = await Monitor.findById(monitorId)
      .select("enabled lockedUntil")
      .lean();

    if (!existing) {
      throw new MonitorCheckError("Monitor not found", 404);
    }

    if (!existing.enabled) {
      throw new MonitorCheckError("Monitor is disabled", 409);
    }

    throw new MonitorCheckError("Monitor check is already in progress", 409);
  }

  const effectiveTimeout =
    typeof options?.timeoutOverrideMs === "number"
      ? Math.max(1000, Math.min(monitor.timeout, options.timeoutOverrideMs))
      : monitor.timeout;

  // Extend lock if configured timeout is larger than minimum lock window
  const desiredLockMs = Math.max(
    MIN_MONITOR_LOCK_MS,
    effectiveTimeout + MONITOR_LOCK_BUFFER_MS,
  );
  let activeLockExpiry = lockExpiry;
  if (desiredLockMs > MIN_MONITOR_LOCK_MS) {
    activeLockExpiry = new Date(now.getTime() + desiredLockMs);
    await Monitor.updateOne(
      { _id: monitor._id, lockedUntil: lockExpiry },
      { $set: { lockedUntil: activeLockExpiry } },
    );
  }

  let lockCleared = false;

  try {
    const result = await performHealthCheck({
      url: monitor.url,
      timeout: effectiveTimeout,
      expectedStatusCodes: monitor.expectedStatusCodes,
    });

    const checkedAt = new Date();

    const nextFailureCount =
      result.status === "success" ? 0 : monitor.failureCount + 1;

    const nextStatus =
      result.status === "success"
        ? "operational"
        : nextFailureCount >= 3
          ? "down"
          : monitor.status;

    // Anchor nextCheckAt to check/cron start time so request duration does not drift intervals
    const scheduleAnchor = options?.startedAt ?? now;
    const nextCheckAt = new Date(
      scheduleAnchor.getTime() + monitor.interval * 1000,
    );

    const [checkResult, updatedMonitor] = await Promise.all([
      CheckResult.create({
        monitorId: monitor._id,
        status: result.status,
        statusCode: result.statusCode,
        responseTime: result.responseTime,
        errorMessage: result.errorMessage ?? undefined,
        checkedAt,
      }),
      Monitor.findOneAndUpdate(
        { _id: monitor._id, enabled: true },
        {
          $set: {
            failureCount: nextFailureCount,
            status: nextStatus,
            lastCheckedAt: checkedAt,
            lastResponseTime: result.responseTime,
            nextCheckAt,
            lockedUntil: null,
          },
        },
        { returnDocument: "after" },
      )
        .select("status")
        .lean(),
    ]);

    if (updatedMonitor) {
      lockCleared = true;
    }

    // If monitor was paused or deleted while check was in flight, skip incident changes
    if (!updatedMonitor) {
      return {
        monitorId: monitor._id,
        checkResult,
        monitorStatus: "paused" as const,
        failureCount: nextFailureCount,
        incidentResult: null,
        incidentError: null,
      };
    }

    let incidentResult = null;
    let incidentError: string | null = null;

    try {
      incidentResult = await manageMonitorIncident({
        monitorId: monitor._id.toString(),
        monitorName: monitor.name,
        monitorStatus: updatedMonitor.status,
        errorMessage: result.errorMessage,
      });
    } catch (error) {
      incidentError =
        error instanceof Error ? error.message : "Incident management failed";

      console.error("Incident Management Error:", {
        monitorId: monitor._id.toString(),
        error: incidentError,
      });
    }

    return {
      monitorId: monitor._id,
      checkResult,
      monitorStatus: updatedMonitor.status,
      failureCount: nextFailureCount,
      incidentResult,
      incidentError,
    };
  } finally {
    if (!lockCleared) {
      await Monitor.updateOne(
        { _id: monitor._id, lockedUntil: activeLockExpiry },
        { $set: { lockedUntil: null } },
      );
    }
  }
}
