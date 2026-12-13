import { NextResponse } from "next/server";
import { CACHE_TAGS, monitorTag, revalidateCacheTags } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import Monitor from "@/models/Monitor";
import {
  MonitorCheckError,
  runMonitorCheck,
} from "@/lib/monitoring/run-monitor-check";
import { acquireCronLock, releaseCronLock } from "@/lib/monitoring/cron-lock";
import { verifyCronHeaderSecret } from "@/lib/monitoring/cron-auth";

export const maxDuration = 30;

const BATCH_LIMIT = 40;
const CONCURRENCY_LIMIT = 8;
// Leave safe headroom below cron-job.org's 30s HTTP timeout
const SOFT_TIME_BUDGET_MS = 18_000;
const HARD_CHECK_DEADLINE_MS = 22_000;
// Small leeway avoids skipping monitors on the next cron tick due to seconds of jitter
const DUE_LEEWAY_MS = 15_000;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

async function handleCronMonitorCheck(request: Request) {
  let ownerToken: string | null = null;
  const executionStartedAt = Date.now();

  try {
    if (!process.env.CRON_SECRET) {
      return jsonNoStore(
        {
          success: false,
          message: "Cron secret is not configured",
        },
        500,
      );
    }

    if (!verifyCronHeaderSecret(request)) {
      return jsonNoStore({ success: false, message: "Unauthorized" }, 401);
    }

    await connectDB();

    ownerToken = await acquireCronLock();

    if (!ownerToken) {
      return jsonNoStore({
        success: true,
        message: "Monitoring is already running. Execution skipped.",
        skipped: true,
        durationMs: Date.now() - executionStartedAt,
      });
    }

    const now = new Date();
    const dueCutoff = new Date(now.getTime() + DUE_LEEWAY_MS);

    const monitors = await Monitor.find({
      enabled: true,
      $and: [
        { $or: [{ nextCheckAt: { $lte: dueCutoff } }, { nextCheckAt: null }] },
        { $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
      ],
    })
      .select("_id interval")
      .sort({ nextCheckAt: 1 })
      .limit(BATCH_LIMIT)
      .lean();

    const results: Array<{
      monitorId: string;
      success: boolean;
      skipped?: boolean;
      monitorStatus?: string;
      statusCode?: number | null;
      responseTime?: number | null;
      incidentAction?: string | null;
      incidentError?: string | null;
      error?: string;
    }> = [];

    let stoppedForTimeBudget = false;
    const cronScheduleAnchor = new Date(executionStartedAt);

    // Execute due checks in bounded parallel batches within cron-job.org's timeout window
    for (let i = 0; i < monitors.length; i += CONCURRENCY_LIMIT) {
      const elapsedMs = Date.now() - executionStartedAt;
      if (elapsedMs >= SOFT_TIME_BUDGET_MS) {
        stoppedForTimeBudget = true;
        break;
      }

      const remainingBudgetMs = HARD_CHECK_DEADLINE_MS - elapsedMs;
      const timeoutOverrideMs = Math.max(3000, remainingBudgetMs);

      const batch = monitors.slice(i, i + CONCURRENCY_LIMIT);
      const settled = await Promise.allSettled(
        batch.map((monitor) =>
          runMonitorCheck(monitor._id.toString(), {
            timeoutOverrideMs,
            startedAt: cronScheduleAnchor,
          }),
        ),
      );

      const failedUpdates: Array<{
        updateOne: {
          filter: { _id: (typeof monitors)[number]["_id"]; enabled: true };
          update: { $set: { nextCheckAt: Date } };
        };
      }> = [];

      for (let j = 0; j < settled.length; j++) {
        const outcome = settled[j];
        const monitor = batch[j];
        const monitorId = monitor._id.toString();

        if (outcome.status === "fulfilled") {
          const val = outcome.value;
          results.push({
            monitorId,
            success: true,
            monitorStatus: val.monitorStatus,
            statusCode: val.checkResult.statusCode ?? null,
            responseTime: val.checkResult.responseTime ?? null,
            incidentAction: val.incidentResult?.action ?? null,
            incidentError: val.incidentError,
          });
        } else {
          const reason = outcome.reason;
          const isLockConflict =
            reason instanceof MonitorCheckError && reason.statusCode === 409;

          if (!isLockConflict) {
            failedUpdates.push({
              updateOne: {
                filter: { _id: monitor._id, enabled: true },
                update: {
                  $set: {
                    nextCheckAt: new Date(
                      cronScheduleAnchor.getTime() + monitor.interval * 1000,
                    ),
                  },
                },
              },
            });
          }

          results.push({
            monitorId,
            success: false,
            skipped: isLockConflict,
            error:
              reason instanceof Error ? reason.message : "Health check failed",
          });
        }
      }

      if (failedUpdates.length > 0) {
        await Monitor.bulkWrite(failedUpdates, { ordered: false });
      }
    }

    const tagsToRevalidate = new Set<string>([
      CACHE_TAGS.monitors,
      CACHE_TAGS.dashboard,
      CACHE_TAGS.analytics,
      CACHE_TAGS.adminOverview,
      CACHE_TAGS.statusPages,
    ]);

    let hasSuccess = false;
    for (const item of results) {
      if (item.success) {
        hasSuccess = true;
        tagsToRevalidate.add(monitorTag(item.monitorId));
        if (
          item.incidentAction === "incident_created" ||
          item.incidentAction === "incident_resolved"
        ) {
          tagsToRevalidate.add(CACHE_TAGS.incidents);
        }
      }
    }

    if (hasSuccess) {
      revalidateCacheTags([...tagsToRevalidate], "max");
    }

    return jsonNoStore({
      success: true,
      message: stoppedForTimeBudget
        ? "Scheduled monitoring completed within time budget (remaining monitors deferred)"
        : "Scheduled monitoring completed",
      partial: stoppedForTimeBudget,
      total: monitors.length,
      processed: results.length,
      successful: results.filter((item) => item.success).length,
      failed: results.filter((item) => !item.success).length,
      durationMs: Date.now() - executionStartedAt,
      incidentManagementFailed: results.filter(
        (item) => item.success && Boolean(item.incidentError),
      ).length,
      results,
    });
  } catch (error) {
    console.error("Cron Monitoring Error:", error);

    return jsonNoStore(
      {
        success: false,
        message: "Scheduled monitoring failed",
      },
      500,
    );
  } finally {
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
