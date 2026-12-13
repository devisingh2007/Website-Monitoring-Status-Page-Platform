import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import {
  clearMemoryMongo,
  startMemoryMongo,
  stopMemoryMongo,
} from "../helpers/mongo";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import {
  canAccessProject,
  canAccessProjectById,
  checkMonitorAccess,
  getAccessibleMonitorIds,
  getAccessibleProjectIds,
  getProjectScopeFilter,
} from "@/lib/auth/scoping";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";

describe("IDOR tenant scoping helpers", () => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherClientId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();

  const ownerUser: AuthenticatedUser = {
    id: ownerId.toString(),
    name: "Owner Client",
    email: "owner@example.com",
    role: "client",
    isActive: true,
  };
  const otherUser: AuthenticatedUser = {
    id: otherClientId.toString(),
    name: "Other Client",
    email: "other@example.com",
    role: "client",
    isActive: true,
  };
  const adminUser: AuthenticatedUser = {
    id: adminId.toString(),
    name: "Admin User",
    email: "admin@example.com",
    role: "admin",
    isActive: true,
  };

  beforeAll(async () => {
    await startMemoryMongo();
  });

  afterEach(async () => {
    await clearMemoryMongo();
  });

  afterAll(async () => {
    await stopMemoryMongo();
  });

  it("returns empty filter for admin and strict userId filter for client", () => {
    expect(getProjectScopeFilter(adminUser)).toEqual({});
    expect(getProjectScopeFilter(ownerUser).userId?.toString()).toBe(
      ownerUser.id,
    );
  });

  it("enforces project and monitor ownership and blocks cross-tenant IDOR access", async () => {
    const ownedProject = await Project.create({
      userId: ownerId,
      name: "Owned App",
      slug: "owned-app",
    });
    const foreignProject = await Project.create({
      userId: otherClientId,
      name: "Foreign App",
      slug: "foreign-app",
    });

    const ownedMonitor = await Monitor.create({
      projectId: ownedProject._id,
      name: "Owned API",
      url: "https://example.com/health",
      type: "api",
    });
    const foreignMonitor = await Monitor.create({
      projectId: foreignProject._id,
      name: "Foreign Web",
      url: "https://example.org",
      type: "website",
    });

    expect(canAccessProject(ownerUser, ownedProject)).toBe(true);
    expect(canAccessProject(otherUser, ownedProject)).toBe(false);
    expect(canAccessProject(adminUser, foreignProject)).toBe(true);

    expect(await canAccessProjectById(ownerUser, ownedProject._id)).toBe(true);
    expect(await canAccessProjectById(ownerUser, foreignProject._id)).toBe(
      false,
    );
    expect(await canAccessProjectById(ownerUser, "invalid-id")).toBe(false);

    const accessibleProjects = await getAccessibleProjectIds(ownerUser);
    expect(accessibleProjects?.map((id) => id.toString())).toEqual([
      ownedProject._id.toString(),
    ]);
    expect(await getAccessibleProjectIds(adminUser)).toBeNull();

    const accessibleMonitors = await getAccessibleMonitorIds(ownerUser);
    expect(accessibleMonitors?.map((id) => id.toString())).toEqual([
      ownedMonitor._id.toString(),
    ]);

    expect(await checkMonitorAccess(ownerUser, ownedMonitor._id)).toEqual({
      exists: true,
      allowed: true,
    });
    expect(await checkMonitorAccess(ownerUser, foreignMonitor._id)).toEqual({
      exists: true,
      allowed: false,
    });
    expect(await checkMonitorAccess(adminUser, foreignMonitor._id)).toEqual({
      exists: true,
      allowed: true,
    });
    expect(
      await checkMonitorAccess(ownerUser, new mongoose.Types.ObjectId()),
    ).toEqual({ exists: false });
  });
});
