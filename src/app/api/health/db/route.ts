import { connection } from "next/server";
import { HEALTH_CACHE_TTL_MS } from "@/lib/constants";
import connectDB from "@/lib/db";
import { consumeRateLimit, getClientIp } from "@/lib/auth/rate-limit";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

let cachedHealthCheck: {
  healthy: boolean;
  checkedAtMs: number;
} | null = null;

export async function GET(request: Request) {
  await connection();

  try {
    const clientIp = getClientIp(request);
    const rateLimit = await consumeRateLimit({
      scope: "health-db",
      identifier: clientIp,
      limit: RATE_LIMIT_MAX_REQUESTS,
      windowMs: RATE_LIMIT_WINDOW_MS,
    });

    if (!rateLimit.allowed) {
      return Response.json(
        { status: "rate_limited" },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        },
      );
    }

    const nowMs = Date.now();
    if (
      cachedHealthCheck &&
      nowMs - cachedHealthCheck.checkedAtMs < HEALTH_CACHE_TTL_MS
    ) {
      return Response.json(
        { status: cachedHealthCheck.healthy ? "ok" : "unavailable" },
        {
          status: cachedHealthCheck.healthy ? 200 : 503,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const mongooseConn = await connectDB();
    const db = mongooseConn.connection.db;
    if (db) {
      await db.admin().ping();
    }

    cachedHealthCheck = { healthy: true, checkedAtMs: nowMs };
    return Response.json(
      { status: "ok" },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    cachedHealthCheck = { healthy: false, checkedAtMs: Date.now() };
    console.error("DB Healthcheck Error:", error);
    return Response.json(
      { status: "unavailable" },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
