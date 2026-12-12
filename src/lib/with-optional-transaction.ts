import "server-only";
import mongoose from "mongoose";

let supportsTransactions: boolean | null = null;

/**
 * Runs work inside a MongoDB transaction on replica sets/Atlas,
 * falling back to non-transactional execution on standalone local instances.
 */
export async function runWithOptionalTransaction<T>(
  work: (session: mongoose.ClientSession | null) => Promise<T>,
): Promise<T> {
  if (supportsTransactions === false) {
    return await work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    supportsTransactions = true;
    return result;
  } catch (error) {
    const err = error as { code?: number; message?: string };
    const isStandaloneError =
      err.code === 20 ||
      Boolean(
        err.message?.includes(
          "Transaction numbers are only allowed on a replica set",
        ),
      );

    if (isStandaloneError) {
      supportsTransactions = false;
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
