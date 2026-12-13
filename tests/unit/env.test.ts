import { afterEach, describe, expect, it, vi } from "vitest";

const ORIGINAL_ENV = { ...process.env };

describe("server env validation", () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.resetModules();
  });

  it("parses valid required and optional server env vars", async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/argus-test";
    process.env.AUTH_SECRET = "a-very-secure-auth-secret-of-32plus-chars";
    process.env.CRON_SECRET = "cron-secret-value";
    process.env.NEXT_PUBLIC_APP_URL = "https://monitor.example.com";
    process.env.TRUSTED_PROXY_HOPS = "2";
    process.env.RESEND_API_KEY = "";

    const { getServerEnv } = await import("@/lib/env");
    const env = getServerEnv();

    expect(env.MONGODB_URI).toBe("mongodb://127.0.0.1:27017/argus-test");
    expect(env.TRUSTED_PROXY_HOPS).toBe(2);
    expect(env.RESEND_API_KEY).toBeUndefined();
  });

  it("fails fast with field name without leaking secret values", async () => {
    const shortSecret = "super-sensitive-but-short";
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/argus-test";
    process.env.AUTH_SECRET = shortSecret;
    process.env.CRON_SECRET = "cron-secret-value";
    process.env.NEXT_PUBLIC_APP_URL = "https://monitor.example.com";

    const { validateServerEnv } = await import("@/lib/env");

    let caughtError: unknown;
    try {
      validateServerEnv();
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(Error);
    const message = (caughtError as Error).message;
    expect(message).toContain("AUTH_SECRET");
    expect(message).not.toContain(shortSecret);
  });
});
