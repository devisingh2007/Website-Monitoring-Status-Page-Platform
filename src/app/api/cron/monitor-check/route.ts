import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { Monitor } from "@/models";
import {
  MonitorCheckError,
  runMonitorCheck,
} from "@/lib/monitoring/run-monitor-check";
import {
  acquireCronLock,
  releaseCronLock,
  renewCronLock,
} from "@/lib/monitoring/cron-lock";
import { verifyCronHeaderSecret } from "@/lib/monitoring/cron-auth";

export const maxDuration = 60;

const BATCH_LIMIT = 40;
const CONCURRENCY_LIMIT = 8;
// Leave headroom under cron-job.org's 30s HTTP timeout so the job is not marked failed
const SOFT_TIME_BUDGET_MS = 20_000;

async function handleCronMonitorCheck(request: Request) {
  let ownerToken: string | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let lockLost = false;
  let heartbeatInProgress = false;
  const executionStartedAt = Date.now();

  try {
    if (!process.env.CRON_SECRET) {
      return NextResponse.json(
        {
          success: false,
          message: "Cron secret is not configured",
        },
        { status: 500 },
      );
    }

    if (!verifyCronHeaderSecret(request)) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    ownerToken = await acquireCronLock();

    if (!ownerToken) {
      return NextResponse.json(
        {
          success: true,
          message: "Monitoring is already running. Execution skipped.",
          skipped: true,
          durationMs: Date.now() - executionStartedAt,
        },
        { status: 200 },
      );
    }

    heartbeat = setInterval(async () => {
      if (heartbeatInProgress || lockLost || !ownerToken) {
        return;
      }

      heartbeatInProgress = true;

      try {
        const renewed = await renewCronLock(ownerToken);

        if (!renewed) {
          lockLost = true;
          console.error("Cron lock lost. Stopping monitoring execution.");
        }
      } catch (error) {
        lockLost = true;
        console.error("Cron lock renewal failed:", error);
      } finally {
        heartbeatInProgress = false;
      }
    }, 30_000);

    const now = new Date();

    const monitors = await Monitor.find({
      enabled: true,
      $and: [
        { $or: [{ nextCheckAt: { $lte: now } }, { nextCheckAt: null }] },
        { $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
      ],
    })
      .select("_id interval")
      .sort({ nextCheckAt: 1 })
      .limit(BATCH_LIMIT)
      .lean();

    const results: Array<{
      monitorId: unknown;
      success: boolean;
      skipped?: boolean;
      incidentManagementSuccess?: boolean;
      incidentError?: string | null;
      data?: Awaited<ReturnType<typeof runMonitorCheck>>;
      error?: string;
    }> = [];

    let stoppedForTimeBudget = false;

    // Execute due checks in bounded parallel batches to stay under external cron timeout
    for (let i = 0; i < monitors.length; i += CONCURRENCY_LIMIT) {
      if (lockLost) {
        console.error("Cron execution stopped because lock was lost.");
        break;
      }

      if (i > 0 && Date.now() - executionStartedAt >= SOFT_TIME_BUDGET_MS) {
        stoppedForTimeBudget = true;
        break;
      }

      const batch = monitors.slice(i, i + CONCURRENCY_LIMIT);
      const settled = await Promise.allSettled(
        batch.map((monitor) => runMonitorCheck(monitor._id.toString())),
      );

      for (let j = 0; j < settled.length; j++) {
        const outcome = settled[j];
        const monitor = batch[j];

        if (outcome.status === "fulfilled") {
          results.push({
            monitorId: monitor._id,
            success: true,
            incidentManagementSuccess: !outcome.value.incidentError,
            incidentError: outcome.value.incidentError,
            data: outcome.value,
          });
        } else {
          const reason = outcome.reason;
          const isLockConflict =
            reason instanceof MonitorCheckError && reason.statusCode === 409;

          if (!isLockConflict) {
            await Monitor.updateOne(
              { _id: monitor._id, enabled: true },
              {
                $set: {
                  nextCheckAt: new Date(Date.now() + monitor.interval * 1000),
                },
              },
            );
          }

          results.push({
            monitorId: monitor._id,
            success: false,
            skipped: isLockConflict,
            error:
              reason instanceof Error ? reason.message : "Health check failed",
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: stoppedForTimeBudget
        ? "Scheduled monitoring completed within time budget (remaining monitors deferred)"
        : "Scheduled monitoring completed",
      partial: stoppedForTimeBudget,
      total: monitors.length,
      successful: results.filter((item) => item.success).length,
      failed: results.filter((item) => !item.success).length,
      durationMs: Date.now() - executionStartedAt,
      incidentManagementFailed: results.filter(
        (item) => item.success && !item.incidentManagementSuccess,
      ).length,
      results,
    });
  } catch (error) {
    console.error("Cron Monitoring Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Scheduled monitoring failed",
      },
      { status: 500 },
    );
  } finally {
    if (heartbeat) {
      clearInterval(heartbeat);
    }

    if (ownerToken) {
      try {
        await releaseCronLock(ownerToken);
      } catch (error) {
        console.error("Cron lock release error:", error);
      }
    }
  }
}

export async function GET(request: Request) {
  return handleCronMonitorCheck(request);
}

export async function POST(request: Request) {
  return handleCronMonitorCheck(request);
}
