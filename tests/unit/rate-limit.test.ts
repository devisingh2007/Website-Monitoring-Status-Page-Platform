import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  clearMemoryMongo,
  startMemoryMongo,
  stopMemoryMongo,
} from "../helpers/mongo";
import {
  consumeRateLimit,
  enforceMutationRateLimit,
  getClientIp,
} from "@/lib/auth/rate-limit";

describe("rate limiting & trusted-proxy IP extraction", () => {
  beforeAll(async () => {
    await startMemoryMongo();
  });

  afterEach(async () => {
    await clearMemoryMongo();
    delete process.env.VERCEL;
    delete process.env.TRUSTED_PROXY_HOPS;
  });

  afterAll(async () => {
    await stopMemoryMongo();
  });

  it("ignores raw spoofable x-forwarded-for when no trusted proxy is configured", () => {
    const req = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-real-ip": "9.9.9.9",
      },
    });

    expect(getClientIp(req)).toBe("unknown");
  });

  it("extracts client IP from x-vercel-forwarded-for when VERCEL=1", () => {
    process.env.VERCEL = "1";
    const req = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1",
        "x-forwarded-for": "198.51.100.99",
      },
    });

    expect(getClientIp(req)).toBe("203.0.113.10");
  });

  it("picks right-to-left hop according to TRUSTED_PROXY_HOPS", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    const req = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-forwarded-for": "spoofed.ip, 203.0.113.42, 10.0.0.2",
      },
    });

    expect(getClientIp(req)).toBe("203.0.113.42");
  });

  it("blocks requests exceeding the bucket limit and returns 429 Retry-After", async () => {
    const first = await consumeRateLimit({
      scope: "test-scope",
      identifier: "203.0.113.5",
      limit: 2,
      windowMs: 60_000,
    });
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = await consumeRateLimit({
      scope: "test-scope",
      identifier: "203.0.113.5",
      limit: 2,
      windowMs: 60_000,
    });
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const blocked = await enforceMutationRateLimit({
      scope: "test-scope",
      identifier: "203.0.113.5",
      limit: 2,
      windowMs: 60_000,
    });
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("Retry-After")).toBeTruthy();
  });
});
