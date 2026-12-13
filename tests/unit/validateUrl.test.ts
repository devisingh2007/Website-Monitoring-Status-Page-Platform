import { beforeEach, describe, expect, it, vi } from "vitest";

const { lookupMock } = vi.hoisted(() => ({
  lookupMock: vi.fn(),
}));

vi.mock("node:dns/promises", () => ({
  lookup: lookupMock,
}));

import { validateMonitorTarget } from "@/lib/monitoring/validateUrl";

describe("validateMonitorTarget SSRF protection", () => {
  beforeEach(() => {
    lookupMock.mockReset();
  });

  it("rejects non-HTTP(S) protocols, embedded credentials, and overly long URLs", async () => {
    expect((await validateMonitorTarget("ftp://example.com")).valid).toBe(
      false,
    );
    expect((await validateMonitorTarget("javascript:alert(1)")).valid).toBe(
      false,
    );
    expect(
      (await validateMonitorTarget("https://user:pass@example.com")).valid,
    ).toBe(false);
    expect(
      (await validateMonitorTarget(`https://example.com/${"a".repeat(2050)}`))
        .valid,
    ).toBe(false);
  });

  it("rejects local and internal hostnames without invoking DNS", async () => {
    for (const url of [
      "http://localhost:3000/api",
      "http://app.localhost/health",
      "http://db.local",
      "http://service.internal",
      "http://metadata.google.internal/computeMetadata/v1/",
    ]) {
      const result = await validateMonitorTarget(url);
      expect(result.valid).toBe(false);
    }

    expect(lookupMock).not.toHaveBeenCalled();
  });

  it("rejects private, loopback, link-local, and IPv4-mapped IPv6 literals", async () => {
    for (const ip of [
      "http://127.0.0.1/admin",
      "http://10.0.0.1/",
      "http://172.16.5.4/",
      "http://192.168.1.1/",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]/",
      "http://[fc00::1]/",
      "http://[fe80::1]/",
      "http://[::ffff:127.0.0.1]/",
    ]) {
      const result = await validateMonitorTarget(ip);
      expect(result.valid).toBe(false);
    }
  });

  it("rejects hostnames that resolve to private/reserved IPs (DNS rebinding guard)", async () => {
    lookupMock.mockResolvedValueOnce([
      { address: "93.184.216.34", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ]);

    const result = await validateMonitorTarget("https://rebind.example.com/");
    expect(result.valid).toBe(false);
    expect(result.message).toMatch(/Private or reserved/i);
  });

  it("accepts public unicast IPv4 and IPv6 targets", async () => {
    lookupMock.mockResolvedValueOnce([{ address: "93.184.216.34", family: 4 }]);
    const v4 = await validateMonitorTarget("https://example.com/health");
    expect(v4).toMatchObject({
      valid: true,
      resolvedIp: "93.184.216.34",
      family: 4,
      normalizedUrl: "https://example.com/health",
    });

    lookupMock.mockResolvedValueOnce([
      { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 },
    ]);
    const v6 = await validateMonitorTarget("https://ipv6.example.com");
    expect(v6).toMatchObject({
      valid: true,
      family: 6,
    });
  });
});
