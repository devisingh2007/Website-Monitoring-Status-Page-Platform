import { describe, expect, it } from "vitest";
import {
  safeCompareSecrets,
  verifyCronHeaderSecret,
} from "@/lib/monitoring/cron-auth";

describe("cron-auth", () => {
  it("compares secrets securely regardless of length", () => {
    expect(safeCompareSecrets("secret-1", "secret-1")).toBe(true);
    expect(safeCompareSecrets("secret-1", "secret-2")).toBe(false);
    expect(safeCompareSecrets("short", "much-longer-secret")).toBe(false);
    expect(safeCompareSecrets("", "secret")).toBe(false);
    expect(safeCompareSecrets(null, "secret")).toBe(false);
  });

  it("verifies Bearer token and x-cron-secret headers against CRON_SECRET", () => {
    const expected = process.env.CRON_SECRET!;

    const bearerReq = new Request(
      "http://localhost:3000/api/cron/monitor-check",
      {
        headers: { authorization: `Bearer ${expected}` },
      },
    );
    expect(verifyCronHeaderSecret(bearerReq)).toBe(true);

    const headerReq = new Request(
      "http://localhost:3000/api/cron/monitor-check",
      {
        headers: { "x-cron-secret": expected },
      },
    );
    expect(verifyCronHeaderSecret(headerReq)).toBe(true);

    const wrongReq = new Request(
      "http://localhost:3000/api/cron/monitor-check",
      {
        headers: { authorization: "Bearer wrong-cron-secret" },
      },
    );
    expect(verifyCronHeaderSecret(wrongReq)).toBe(false);

    const missingReq = new Request(
      "http://localhost:3000/api/cron/monitor-check",
    );
    expect(verifyCronHeaderSecret(missingReq)).toBe(false);
  });
});
