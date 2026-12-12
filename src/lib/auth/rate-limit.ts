import connectDB from "@/lib/db";
import AuthRateLimit from "@/models/AuthRateLimit";

export interface RateLimitInput {
  scope: string;
  identifier: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp.slice(0, 64);
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }

  return "unknown";
}

async function incrementBucket(
  bucketKey: string,
  expiresAt: Date,
): Promise<number> {
  try {
    const doc = await AuthRateLimit.findOneAndUpdate(
      { key: bucketKey },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt },
      },
      {
        upsert: true,
        returnDocument: "after",
        projection: { count: 1, _id: 0 },
      },
    ).lean();

    return doc?.count ?? 1;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const doc = await AuthRateLimit.findOneAndUpdate(
        { key: bucketKey },
        { $inc: { count: 1 } },
        {
          returnDocument: "after",
          projection: { count: 1, _id: 0 },
        },
      ).lean();

      return doc?.count ?? 1;
    }

    throw error;
  }
}

export async function consumeRateLimit({
  scope,
  identifier,
  limit,
  windowMs,
}: RateLimitInput): Promise<RateLimitResult> {
  if (limit <= 0 || windowMs <= 0) {
    throw new Error("Rate limit and windowMs must be positive numbers");
  }

  const now = Date.now();
  const bucket = Math.floor(now / windowMs);
  const safeIdentifier =
    identifier.trim().toLowerCase().slice(0, 128) || "unknown";
  const bucketKey = `${scope}:${safeIdentifier}:${bucket}`;
  const expiresAt = new Date((bucket + 1) * windowMs + 60_000);

  await connectDB();

  const count = await incrementBucket(bucketKey, expiresAt);
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil(((bucket + 1) * windowMs - now) / 1000),
  );

  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds,
  };
}
