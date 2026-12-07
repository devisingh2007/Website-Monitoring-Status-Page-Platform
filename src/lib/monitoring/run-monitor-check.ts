import mongoose from "mongoose";
import connectDB from "../db";
import { CheckResult, Monitor } from "@/models";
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

export async function runMonitorCheck(monitorId: string) {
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
  );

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

  // Extend lock if configured timeout is larger than minimum lock window
  const desiredLockMs = Math.max(
    MIN_MONITOR_LOCK_MS,
    monitor.timeout + MONITOR_LOCK_BUFFER_MS,
  );
  let activeLockExpiry = lockExpiry;
  if (desiredLockMs > MIN_MONITOR_LOCK_MS) {
    activeLockExpiry = new Date(now.getTime() + desiredLockMs);
    await Monitor.updateOne(
      { _id: monitor._id, lockedUntil: lockExpiry },
      { $set: { lockedUntil: activeLockExpiry } },
    );
  }

  try {
    const result = await performHealthCheck({
      url: monitor.url,
      timeout: monitor.timeout,
      expectedStatusCodes: monitor.expectedStatusCodes,
    });

    const checkResult = await CheckResult.create({
      monitorId: monitor._id,
      status: result.status,
      statusCode: result.statusCode,
      responseTime: result.responseTime,
      errorMessage: result.errorMessage ?? undefined,
    });

    const nextFailureCount =
      result.status === "success" ? 0 : monitor.failureCount + 1;

    const nextStatus =
      result.status === "success"
        ? "operational"
        : nextFailureCount >= 3
          ? "down"
          : monitor.status;

    const checkedAt = new Date();
    const nextCheckAt = new Date(checkedAt.getTime() + monitor.interval * 1000);

    const updatedMonitor = await Monitor.findOneAndUpdate(
      { _id: monitor._id, enabled: true },
      {
        $set: {
          failureCount: nextFailureCount,
          status: nextStatus,
          lastCheckedAt: checkedAt,
          lastResponseTime: result.responseTime,
          nextCheckAt,
        },
      },
      { new: true },
    );

    const effectiveStatus = updatedMonitor?.status ?? nextStatus;

    let incidentResult = null;
    let incidentError: string | null = null;

    try {
      incidentResult = await manageMonitorIncident({
        monitorId: monitor._id.toString(),
        monitorStatus: effectiveStatus,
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
      monitorStatus: effectiveStatus,
      failureCount: nextFailureCount,
      incidentResult,
      incidentError,
    };
  } finally {
    await Monitor.updateOne(
      { _id: monitor._id, lockedUntil: activeLockExpiry },
      { $set: { lockedUntil: null } },
    );
  }
}
