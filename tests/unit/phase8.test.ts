import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import mongoose from "mongoose";
import {
  clearMemoryMongo,
  startMemoryMongo,
  stopMemoryMongo,
} from "../helpers/mongo";

vi.mock("@/lib/db", () => ({
  default: startMemoryMongo,
}));

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { cleanupExpiredCheckResults } from "@/lib/monitoring/cleanup";
import { manageMonitorIncident } from "@/lib/monitoring/incident-manager";
import { NoopEmailAdapter } from "@/lib/notifications/noop-adapter";
import { ResendEmailAdapter } from "@/lib/notifications/resend-adapter";
import { getPublicStatusPageBySlug } from "@/lib/queries/status-page";
import { POST as forgotPasswordPost } from "@/app/api/auth/forgot-password/route";
import { POST as resetPasswordPost } from "@/app/api/auth/reset-password/route";
import CheckResult from "@/models/CheckResult";
import Incident from "@/models/Incident";
import Monitor from "@/models/Monitor";
import PasswordResetToken from "@/models/PasswordResetToken";
import Project from "@/models/Project";
import Settings, { SETTINGS_ID } from "@/models/Settings";
import User from "@/models/User";
import { runMigrations } from "../../migrations/runner.mjs";

describe("Phase 8 retention, maintenance, alerts, migrations, reset, and status pages", () => {
  beforeAll(async () => {
    await startMemoryMongo();
  });

  afterEach(async () => {
    await clearMemoryMongo();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await stopMemoryMongo();
  });

  it("suppresses auto-incidents and alerts during maintenanceMode", async () => {
    await Settings.create({
      _id: SETTINGS_ID,
      maintenanceMode: true,
      emailAlertsEnabled: true,
      alertEmail: "ops@example.com",
      notifyOnDown: true,
    });

    const monitor = await Monitor.create({
      projectId: new mongoose.Types.ObjectId(),
      name: "Maintained API",
      url: "https://example.com/health",
      type: "api",
    });

    const result = await manageMonitorIncident({
      monitorId: monitor._id.toString(),
      monitorName: monitor.name,
      monitorStatus: "down",
      errorMessage: "HTTP 503",
    });

    expect(result.action).toBe("no_action");
    expect(result.maintenanceSuppressed).toBe(true);
    expect(await Incident.countDocuments()).toBe(0);
  });

  it("deduplicates down/recovery notifications without blocking", async () => {
    await Settings.create({
      _id: SETTINGS_ID,
      maintenanceMode: false,
      emailAlertsEnabled: true,
      alertEmail: "alerts@example.com",
      notifyOnDown: true,
      notifyOnRecovery: true,
    });

    const monitor = await Monitor.create({
      projectId: new mongoose.Types.ObjectId(),
      name: "Edge API",
      url: "https://example.com/edge",
      type: "api",
    });

    const downRes = await manageMonitorIncident({
      monitorId: monitor._id.toString(),
      monitorName: monitor.name,
      monitorStatus: "down",
    });
    expect(downRes.action).toBe("incident_created");

    const updatedAfterDown = await Incident.findById(
      downRes.incident?._id,
    ).lean();
    expect(updatedAfterDown?.downAlertSentAt).toBeTruthy();

    const upRes = await manageMonitorIncident({
      monitorId: monitor._id.toString(),
      monitorName: monitor.name,
      monitorStatus: "operational",
    });
    expect(upRes.action).toBe("incident_resolved");

    const updatedAfterUp = await Incident.findById(
      downRes.incident?._id,
    ).lean();
    expect(updatedAfterUp?.recoveryAlertSentAt).toBeTruthy();
  });

  it("prunes expired check results in batches using Settings.retentionDays", async () => {
    await Settings.create({ _id: SETTINGS_ID, retentionDays: 7 });
    const monitorId = new mongoose.Types.ObjectId();
    const now = new Date("2026-12-14T12:00:00.000Z");

    await CheckResult.insertMany([
      {
        monitorId,
        status: "success",
        checkedAt: new Date("2026-12-01T12:00:00.000Z"),
      },
      {
        monitorId,
        status: "failure",
        checkedAt: new Date("2026-12-03T12:00:00.000Z"),
      },
      {
        monitorId,
        status: "success",
        checkedAt: new Date("2026-12-13T12:00:00.000Z"),
      },
    ]);

    const logSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const summary = await cleanupExpiredCheckResults({ batchSize: 1, now });

    expect(summary.deletedCount).toBe(2);
    expect(summary.retentionDays).toBe(7);
    expect(summary.batches).toBe(2);
    expect(await CheckResult.countDocuments()).toBe(1);
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining("[cron:cleanup] Deleted 2 check results"),
    );
  });

  it("dispatches emails cleanly via Resend adapter and redacts PII in Noop adapter", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "msg_123" }), { status: 200 }),
      );

    const resend = new ResendEmailAdapter("re_test_key");
    const ok = await resend.send({
      to: "ops@example.com",
      subject: "Test",
      text: "Body",
    });
    expect(ok).toEqual({
      sent: true,
      provider: "resend",
      messageId: "msg_123",
    });
    expect(fetchSpy).toHaveBeenCalledOnce();

    const logSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const noop = new NoopEmailAdapter();
    const fallback = await noop.send({
      to: "sensitive.user@example.com",
      subject: "Reset",
      text: "Token inside",
    });
    expect(fallback).toEqual({ sent: false, provider: "noop" });
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining("[notifications:noop]"),
      expect.objectContaining({ to: "se***@example.com" }),
    );
  });

  it("applies versioned migrations idempotently", async () => {
    const first = await runMigrations(mongoose.connection.db!);
    expect(first.every((m) => m.status === "applied")).toBe(true);

    const second = await runMigrations(mongoose.connection.db!);
    expect(second.every((m) => m.status === "already_applied")).toBe(true);
  });

  it("handles password reset with single-use hashed token and no enumeration", async () => {
    const passwordHash = await hashPassword("OldPassword123!");
    const user = await User.create({
      name: "Reset Tester",
      email: "reset@example.com",
      passwordHash,
      role: "client",
      isActive: true,
      tokenVersion: 1,
    });

    const missingUserRes = await forgotPasswordPost(
      new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: "nobody@example.com" }),
      }),
    );
    expect(missingUserRes.status).toBe(200);

    const existingUserRes = await forgotPasswordPost(
      new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: "reset@example.com" }),
      }),
    );
    expect(existingUserRes.status).toBe(200);

    const storedToken = await PasswordResetToken.findOne({
      userId: user._id,
    }).lean();
    expect(storedToken).toBeTruthy();

    // Reconstruct verifiable token test by creating known raw token hash cleanly:
    const knownToken = "a".repeat(64);
    const { createHash } = await import("node:crypto");
    await PasswordResetToken.create({
      userId: user._id,
      tokenHash: createHash("sha256").update(knownToken).digest("hex"),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });

    const resetRes = await resetPasswordPost(
      new Request("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          token: knownToken,
          newPassword: "NewSecurePassword123!",
        }),
      }),
    );
    expect(resetRes.status).toBe(200);

    const updatedUser = await User.findById(user._id)
      .select("+passwordHash tokenVersion")
      .lean();
    expect(updatedUser?.tokenVersion).toBe(2);
    expect(
      await verifyPassword(
        "NewSecurePassword123!",
        updatedUser?.passwordHash ?? "",
      ),
    ).toBe(true);

    // Replay with the same single-use token must fail cleanly
    const replayRes = await resetPasswordPost(
      new Request("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          token: knownToken,
          newPassword: "AnotherPassword123!",
        }),
      }),
    );
    expect(replayRes.status).toBe(400);
  });

  it("exposes public status pages only when opted in and omits private URLs", async () => {
    const privateProj = await Project.create({
      name: "Private Project",
      slug: "private-proj",
      isActive: true,
      publicStatusEnabled: false,
    });
    const publicProj = await Project.create({
      name: "Public API",
      slug: "public-api",
      isActive: true,
      publicStatusEnabled: true,
      publicStatusNoIndex: true,
    });

    await Monitor.create([
      {
        projectId: privateProj._id,
        name: "Hidden Monitor",
        url: "https://hidden.example.com/admin",
        type: "api",
      },
      {
        projectId: publicProj._id,
        name: "Public Gateway",
        url: "https://internal-gateway.example.com/secret-path",
        type: "api",
        status: "operational",
      },
    ]);

    expect(await getPublicStatusPageBySlug("private-proj")).toBeNull();

    const publicView = await getPublicStatusPageBySlug("public-api");
    expect(publicView).not.toBeNull();
    expect(publicView?.publicStatusNoIndex).toBe(true);
    expect(publicView?.monitors).toHaveLength(1);
    expect(JSON.stringify(publicView)).not.toContain("secret-path");
  });
});
