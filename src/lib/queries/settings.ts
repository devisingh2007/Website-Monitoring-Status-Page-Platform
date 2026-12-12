import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import connectDB from "@/lib/db";
import type {
  SettingsSystemInfo,
  SupportedTimezone,
  WorkspaceSettings,
} from "@/lib/settings-types";
import Settings, { SETTINGS_ID } from "@/models/Settings";

/**
 * Loads the singleton workspace settings document, creating it on first run.
 */
export async function getOrCreateSettings() {
  const existing = await Settings.findById(SETTINGS_ID).lean();
  if (existing) return existing;

  try {
    const created = await Settings.create({ _id: SETTINGS_ID });
    return created.toObject();
  } catch (error) {
    const mongoError = error as { code?: number };
    if (mongoError.code === 11000) {
      const retry = await Settings.findById(SETTINGS_ID).lean();
      if (retry) return retry;
    }
    throw error;
  }
}

/**
 * Returns serialized workspace settings and runtime system flags for SSR and API handlers.
 */
export async function getWorkspaceSettingsPayload(): Promise<{
  data: WorkspaceSettings;
  system: SettingsSystemInfo;
}> {
  "use cache";
  cacheLife("workspaceSettings");
  cacheTag("workspace-settings");

  await connectDB();
  const settings = await getOrCreateSettings();

  return {
    data: {
      workspaceName: settings.workspaceName,
      timezone: settings.timezone as SupportedTimezone,
      defaultInterval: settings.defaultInterval,
      defaultTimeout: settings.defaultTimeout,
      defaultExpectedStatusCodes: [...settings.defaultExpectedStatusCodes],
      failureThreshold: settings.failureThreshold,
      responseTimeThresholdMs: settings.responseTimeThresholdMs ?? null,
      retentionDays: settings.retentionDays,
      emailAlertsEnabled: settings.emailAlertsEnabled,
      alertEmail: settings.alertEmail,
      notifyOnDown: settings.notifyOnDown,
      notifyOnRecovery: settings.notifyOnRecovery,
      maintenanceMode: settings.maintenanceMode,
      maintenanceMessage: settings.maintenanceMessage,
      updatedAt: settings.updatedAt
        ? new Date(settings.updatedAt).toISOString()
        : undefined,
    },
    system: {
      dbConnected: true,
      cronConfigured: Boolean(process.env.CRON_SECRET),
    },
  };
}
