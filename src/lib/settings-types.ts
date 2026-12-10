export type SupportedTimezone =
  | "Asia/Kolkata"
  | "UTC"
  | "America/New_York"
  | "Europe/London"
  | "Asia/Singapore";

export interface WorkspaceSettings {
  workspaceName: string;
  timezone: SupportedTimezone;
  defaultInterval: number;
  defaultTimeout: number;
  defaultExpectedStatusCodes: number[];
  failureThreshold: number;
  responseTimeThresholdMs: number | null;
  retentionDays: number;
  emailAlertsEnabled: boolean;
  alertEmail: string;
  notifyOnDown: boolean;
  notifyOnRecovery: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  updatedAt?: string;
}

export interface SettingsSystemInfo {
  dbConnected: boolean;
  cronConfigured: boolean;
}
