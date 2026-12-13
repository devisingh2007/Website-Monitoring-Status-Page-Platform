import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSessionCookieOptions,
  SESSION_REFRESH_THRESHOLD_SECONDS,
  SESSION_TTL_SECONDS,
  shouldRefreshSession,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session";

describe("session token lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("signs and verifies a valid session token", async () => {
    const token = await signSessionToken({
      id: "507f1f77bcf86cd799439011",
      email: "alice@example.com",
      name: "Alice",
      role: "client",
      tokenVersion: 3,
    });

    const payload = await verifySessionToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.sub).toBe("507f1f77bcf86cd799439011");
    expect(payload?.email).toBe("alice@example.com");
    expect(payload?.role).toBe("client");
    expect(payload?.tokenVersion).toBe(3);
    expect(payload && payload.exp - payload.iat).toBe(SESSION_TTL_SECONDS);
  });

  it("rejects tampered tokens and invalid structures", async () => {
    const token = await signSessionToken({
      id: "507f1f77bcf86cd799439011",
      email: "bob@example.com",
      name: "Bob",
      role: "admin",
      tokenVersion: 0,
    });

    const parts = token.split(".");
    expect(parts).toHaveLength(3);

    const flippedSig = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -2)}aa`;
    expect(await verifySessionToken(flippedSig)).toBeNull();
    expect(await verifySessionToken("not.a.jwt")).toBeNull();
    expect(await verifySessionToken(undefined)).toBeNull();
  });

  it("rejects expired tokens after SESSION_TTL_SECONDS", async () => {
    const token = await signSessionToken({
      id: "507f1f77bcf86cd799439011",
      email: "bob@example.com",
      name: "Bob",
      role: "client",
      tokenVersion: 1,
    });

    vi.advanceTimersByTime((SESSION_TTL_SECONDS + 5) * 1000);
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("triggers sliding refresh only once past half of session TTL", async () => {
    const token = await signSessionToken({
      id: "507f1f77bcf86cd799439011",
      email: "bob@example.com",
      name: "Bob",
      role: "client",
      tokenVersion: 0,
    });

    const payload = await verifySessionToken(token);
    expect(payload).not.toBeNull();
    if (!payload) return;

    expect(shouldRefreshSession(payload)).toBe(false);

    vi.advanceTimersByTime((SESSION_REFRESH_THRESHOLD_SECONDS + 60) * 1000);
    expect(shouldRefreshSession(payload)).toBe(true);
  });

  it("returns hardened cookie options", () => {
    const opts = getSessionCookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.maxAge).toBe(SESSION_TTL_SECONDS);
  });
});
