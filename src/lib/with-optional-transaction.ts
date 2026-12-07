import mongoose from "mongoose";

/**
 * Runs work inside a MongoDB transaction on replica sets/Atlas,
 * falling back to non-transactional execution on standalone local instances.
 */
export async function runWithOptionalTransaction<T>(
  work: (session: mongoose.ClientSession | null) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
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
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
