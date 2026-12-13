import "server-only";
import connectDB from "@/lib/db";
import CheckResult from "@/models/CheckResult";
import Settings, { SETTINGS_ID } from "@/models/Settings";

const DEFAULT_RETENTION_DAYS = 30;
const DEFAULT_BATCH_SIZE = 1000;
const DEFAULT_MAX_BATCHES = 20;
const DEFAULT_MAX_DURATION_MS = 15_000;

export interface CleanupOptions {
  batchSize?: number;
  maxBatches?: number;
  maxDurationMs?: number;
  now?: Date;
}

export interface CleanupResult {
  deletedCount: number;
  retentionDays: number;
  cutoffDate: string;
  batches: number;
  truncated: boolean;
}

/**
 * Deletes CheckResult documents older than the configured workspace retentionDays
 * in bounded batches and logs every purge summary.
 */
export async function cleanupExpiredCheckResults(
  options: CleanupOptions = {},
): Promise<CleanupResult> {
  await connectDB();

  const batchSize = Math.max(1, options.batchSize ?? DEFAULT_BATCH_SIZE);
  const maxBatches = Math.max(1, options.maxBatches ?? DEFAULT_MAX_BATCHES);
  const maxDurationMs = Math.max(
    1000,
    options.maxDurationMs ?? DEFAULT_MAX_DURATION_MS,
  );
  const startedAt = Date.now();
  const now = options.now ?? new Date();

  const settings = await Settings.findById(SETTINGS_ID)
    .select("retentionDays")
    .lean();
  const retentionDays =
    typeof settings?.retentionDays === "number" && settings.retentionDays > 0
      ? settings.retentionDays
      : DEFAULT_RETENTION_DAYS;

  const cutoffDate = new Date(now.getTime() - retentionDays * 86_400_000);

  let deletedCount = 0;
  let batches = 0;
  let truncated = false;

  while (batches < maxBatches) {
    if (Date.now() - startedAt >= maxDurationMs) {
      truncated = true;
      break;
    }

    const expiredDocs = await CheckResult.find({
      checkedAt: { $lt: cutoffDate },
    })
      .select("_id")
      .limit(batchSize)
      .lean();

    if (expiredDocs.length === 0) {
      break;
    }

    const ids = expiredDocs.map((doc) => doc._id);
    const deleteOutcome = await CheckResult.deleteMany({ _id: { $in: ids } });
    deletedCount += deleteOutcome.deletedCount ?? 0;
    batches += 1;

    if (expiredDocs.length < batchSize) {
      break;
    }

    if (batches >= maxBatches) {
      const hasMore = await CheckResult.exists({
        checkedAt: { $lt: cutoffDate },
      });
      truncated = Boolean(hasMore);
    }
  }

  console.info(
    `[cron:cleanup] Deleted ${deletedCount} check results older than ${retentionDays} days (cutoff ${cutoffDate.toISOString()}, batches=${batches}, truncated=${truncated})`,
  );

  return {
    deletedCount,
    retentionDays,
    cutoffDate: cutoffDate.toISOString(),
    batches,
    truncated,
  };
}
