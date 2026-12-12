import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import connectDB from "@/lib/db";
import User from "@/models/User";

export interface AdminSetupStatus {
  needsAdminSetup: boolean;
  requiresSetupSecret: boolean;
}

/**
 * Checks whether initial administrator onboarding is still pending.
 */
export async function getAdminSetupStatus(): Promise<AdminSetupStatus> {
  "use cache";
  cacheLife("workspaceSettings");
  cacheTag("admin-setup");

  await connectDB();

  const adminExists = Boolean(await User.exists({ role: "admin" }));
  const requiresSetupSecret = Boolean(process.env.ADMIN_SETUP_SECRET?.trim());

  return {
    needsAdminSetup: !adminExists,
    requiresSetupSecret,
  };
}
