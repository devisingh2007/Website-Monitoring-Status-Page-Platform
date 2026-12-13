import "server-only";
import { randomUUID } from "node:crypto";
import CronLock from "@/models/CronLock";

const DEFAULT_LOCK_ID = "monitor-check";
const LOCK_DURATION = 3 * 60 * 1000;

export async function acquireCronLock(lockId = DEFAULT_LOCK_ID) {
  const ownerToken = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + LOCK_DURATION);
  try {
    const lock = await CronLock.findOneAndUpdate(
      {
        _id: lockId,
        expiresAt: { $lte: now },
      },
      {
        $set: {
          ownerToken,
          expiresAt,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
      },
    );

    return lock ? ownerToken : null;
  } catch (error) {
    const mongoError = error as { code?: number };
    if (mongoError.code === 11000) return null;

    throw error;
  }
}
export async function renewCronLock(
  ownerToken: string,
  lockId = DEFAULT_LOCK_ID,
) {
  const result = await CronLock.updateOne(
    {
      _id: lockId,
      ownerToken,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        expiresAt: new Date(Date.now() + LOCK_DURATION),
      },
    },
  );
  return result.modifiedCount === 1;
}
export async function releaseCronLock(
  ownerToken: string,
  lockId = DEFAULT_LOCK_ID,
) {
  await CronLock.deleteOne({
    _id: lockId,
    ownerToken,
  });
}
