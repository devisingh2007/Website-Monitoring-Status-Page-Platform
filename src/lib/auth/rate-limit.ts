import "server-only";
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

function getTrustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS?.trim();
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, 10);
}

/**
 * Resolves the client IP from platform-verified proxy headers (on Vercel) or
 * from the right side of x-forwarded-for using TRUSTED_PROXY_HOPS rather than
 * trusting spoofable leftmost x-forwarded-for values.
 */
export function getClientIp(request: Request): string {
  if (process.env.VERCEL === "1") {
    const vercelIp = request.headers
      .get("x-vercel-forwarded-for")
      ?.split(",")[0]
      ?.trim();
    if (vercelIp) {
      return vercelIp.slice(0, 64);
    }

    const vercelRealIp = request.headers.get("x-real-ip")?.trim();
    if (vercelRealIp) {
      return vercelRealIp.slice(0, 64);
    }
  }

  const trustedHops = getTrustedProxyHops();
  if (trustedHops > 0) {
    const forwardedFor = request.headers.get("x-forwarded-for");
    if (forwardedFor) {
      const ips = forwardedFor
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
      if (ips.length > 0) {
        const targetIndex = Math.max(0, ips.length - trustedHops);
        return ips[targetIndex].slice(0, 64);
      }
    }

    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) {
      return realIp.slice(0, 64);
    }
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

import { createRateLimitResponse } from "@/lib/auth/route-helpers";
import type { NextResponse } from "next/server";

export async function enforceMutationRateLimit({
  scope,
  identifier,
  limit = 60,
  windowMs = 60_000,
}: RateLimitInput): Promise<NextResponse | null> {
  const result = await consumeRateLimit({
    scope,
    identifier,
    limit,
    windowMs,
  });

  if (!result.allowed) {
    return createRateLimitResponse(result.retryAfterSeconds);
  }

  return null;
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
