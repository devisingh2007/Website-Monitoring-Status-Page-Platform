"use client";

import { Activity, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock3,
  Database,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import type {
  SettingsSystemInfo,
  SupportedTimezone,
  WorkspaceSettings,
} from "@/lib/settings-types";

interface SettingsApiResponse {
  success: boolean;
  message?: string;
  data: WorkspaceSettings;
  system?: SettingsSystemInfo;
}

interface WorkspaceSettingsPanelProps {
  initialData?: WorkspaceSettings;
  initialSystem?: SettingsSystemInfo;
  hideHeader?: boolean;
}

const SETTINGS_UPDATED_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function formatSettingsUpdatedAt(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : SETTINGS_UPDATED_FORMATTER.format(parsed);
}

const DEFAULT_SETTINGS: WorkspaceSettings = {
  workspaceName: "ArgusSiteSentinel",
  timezone: "Asia/Kolkata",
  defaultInterval: 300,
  defaultTimeout: 10000,
  defaultExpectedStatusCodes: [200],
  failureThreshold: 3,
  responseTimeThresholdMs: 2000,
  retentionDays: 30,
  emailAlertsEnabled: false,
  alertEmail: "",
  notifyOnDown: true,
  notifyOnRecovery: true,
  maintenanceMode: false,
  maintenanceMessage: "",
};

const INTERVAL_OPTIONS = [
  { label: "5 minutes", value: 300 },
  { label: "10 minutes", value: 600 },
  { label: "15 minutes", value: 900 },
  { label: "20 minutes", value: 1200 },
  { label: "25 minutes", value: 1500 },
  { label: "30 minutes", value: 1800 },
];

const TIMEOUT_OPTIONS = [
  { label: "5 seconds", value: 5000 },
  { label: "10 seconds", value: 10000 },
  { label: "15 seconds", value: 15000 },
  { label: "20 seconds", value: 20000 },
  { label: "30 seconds", value: 30000 },
];

const RETENTION_OPTIONS = [
  { label: "7 days", value: 7 },
  { label: "14 days", value: 14 },
  { label: "30 days", value: 30 },
  { label: "60 days", value: 60 },
  { label: "90 days", value: 90 },
];

const TIMEZONE_OPTIONS: Array<{ label: string; value: SupportedTimezone }> = [
  { label: "India Standard Time (Asia/Kolkata)", value: "Asia/Kolkata" },
  { label: "Coordinated Universal Time (UTC)", value: "UTC" },
  { label: "US Eastern (America/New_York)", value: "America/New_York" },
  { label: "UK / London (Europe/London)", value: "Europe/London" },
  { label: "Singapore (Asia/Singapore)", value: "Asia/Singapore" },
];

export default function WorkspaceSettingsPanel({
  initialData,
  initialSystem,
  hideHeader = false,
}: WorkspaceSettingsPanelProps) {
  const [form, setForm] = useState<WorkspaceSettings>(
    () => initialData ?? DEFAULT_SETTINGS,
  );
  const [statusCodesInput, setStatusCodesInput] = useState(() =>
    (initialData?.defaultExpectedStatusCodes ?? [200]).join(", "),
  );
  const [thresholdInput, setThresholdInput] = useState(() => {
    const threshold =
      initialData !== undefined
        ? initialData.responseTimeThresholdMs
        : DEFAULT_SETTINGS.responseTimeThresholdMs;
    return threshold !== null ? String(threshold) : "";
  });
  const [systemStatus, setSystemStatus] = useState<SettingsSystemInfo>(
    () =>
      initialSystem ?? {
        dbConnected: true,
        cronConfigured: false,
      },
  );

  const [loading, setLoading] = useState(() => !initialData);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const applyLoadedSettings = useCallback((result: SettingsApiResponse) => {
    const loaded = result.data;
    setForm(loaded);
    setStatusCodesInput(loaded.defaultExpectedStatusCodes.join(", "));
    setThresholdInput(
      loaded.responseTimeThresholdMs !== null
        ? String(loaded.responseTimeThresholdMs)
        : "",
    );
    if (result.system) {
      setSystemStatus(result.system);
    }
    setError("");
  }, []);

  useEffect(() => {
    if (initialData && refreshKey === 0) {
      return;
    }

    const controller = new AbortController();
    let isCurrent = true;

    fetch("/api/settings", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = (await response.json()) as SettingsApiResponse;
        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.message || "Failed to load settings");
        }
        return result;
      })
      .then((result) => {
        if (!isCurrent) return;
        applyLoadedSettings(result);
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Unable to load settings.",
        );
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [applyLoadedSettings, initialData, refreshKey]);

  function handleReload() {
    setLoading(true);
    setSuccessMessage("");
    setError("");
    setRefreshKey((prev) => prev + 1);
  }

  function handleRestoreDefaults() {
    setForm(DEFAULT_SETTINGS);
    setStatusCodesInput(DEFAULT_SETTINGS.defaultExpectedStatusCodes.join(", "));
    setThresholdInput(String(DEFAULT_SETTINGS.responseTimeThresholdMs));
    setError("");
    setSuccessMessage(
      "Default values restored in form. Click Save Changes to apply.",
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccessMessage("");

      const parsedCodes = statusCodesInput
        .split(",")
        .map((code) => code.trim())
        .filter(Boolean)
        .map(Number);

      if (
        parsedCodes.length === 0 ||
        parsedCodes.some(
          (code) => !Number.isInteger(code) || code < 200 || code > 599,
        )
      ) {
        throw new Error(
          "Enter valid HTTP status codes between 200 and 599 separated by commas.",
        );
      }

      const trimmedThreshold = thresholdInput.trim();
      let parsedThreshold: number | null = null;
      if (trimmedThreshold !== "") {
        const num = Number(trimmedThreshold);
        if (!Number.isInteger(num) || num < 100 || num > 30000) {
          throw new Error(
            "Response time threshold must be an integer between 100 and 30000 ms (or leave blank to disable).",
          );
        }
        parsedThreshold = num;
      }

      const payload = {
        workspaceName: form.workspaceName.trim(),
        timezone: form.timezone,
        defaultInterval: form.defaultInterval,
        defaultTimeout: form.defaultTimeout,
        defaultExpectedStatusCodes: [...new Set(parsedCodes)],
        failureThreshold: form.failureThreshold,
        responseTimeThresholdMs: parsedThreshold,
        retentionDays: form.retentionDays,
        emailAlertsEnabled: form.emailAlertsEnabled,
        alertEmail: form.alertEmail.trim(),
        notifyOnDown: form.notifyOnDown,
        notifyOnRecovery: form.notifyOnRecovery,
        maintenanceMode: form.maintenanceMode,
        maintenanceMessage: form.maintenanceMessage.trim(),
      };

      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json()) as SettingsApiResponse;
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Failed to save settings.");
      }

      applyLoadedSettings(result);
      setSuccessMessage("Application settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      {!hideHeader ? (
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Settings size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Global Workspace Settings
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Configure platform defaults, alert preferences, retention, and
                maintenance mode.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReload}
            disabled={loading || saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Reload
          </button>
        </header>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleReload}
            disabled={loading || saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Reload
          </button>
        </div>
      )}

      {/* Banners */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
          <button
            type="button"
            onClick={handleReload}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          <CheckCircle2 size={18} className="shrink-0" />
          <p>{successMessage}</p>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Workspace & Regional */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Globe size={19} className="text-blue-600" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Workspace Preferences
                </h2>
                <p className="text-xs text-slate-500">
                  General display name and timezone used across reports.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="workspace-name"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Workspace Name
                </label>
                <input
                  id="workspace-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.workspaceName}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      workspaceName: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="workspace-timezone"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Display Timezone
                </label>
                <select
                  id="workspace-timezone"
                  value={form.timezone}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      timezone: e.target.value as SupportedTimezone,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {TIMEZONE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Default Monitoring Settings */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Clock3 size={19} className="text-blue-600" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Monitoring Defaults
                </h2>
                <p className="text-xs text-slate-500">
                  Default check intervals, failure thresholds, and check history
                  retention.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="default-interval"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Default Check Interval
                </label>
                <select
                  id="default-interval"
                  value={form.defaultInterval}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      defaultInterval: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {INTERVAL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="default-timeout"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Default Request Timeout
                </label>
                <select
                  id="default-timeout"
                  value={form.defaultTimeout}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      defaultTimeout: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {TIMEOUT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="failure-threshold"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Failures Before Incident
                </label>
                <input
                  id="failure-threshold"
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={form.failureThreshold}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      failureThreshold: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Consecutive failed checks (1–10).
                </p>
              </div>

              <div>
                <label
                  htmlFor="expected-codes"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Default Expected Status Codes
                </label>
                <input
                  id="expected-codes"
                  type="text"
                  required
                  value={statusCodesInput}
                  onChange={(e) => setStatusCodesInput(e.target.value)}
                  placeholder="200, 201, 204"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Comma-separated HTTP codes (200–599).
                </p>
              </div>

              <div>
                <label
                  htmlFor="latency-threshold"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Slow Response Threshold (ms)
                </label>
                <input
                  id="latency-threshold"
                  type="number"
                  min={100}
                  max={30000}
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  placeholder="e.g. 2000"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Leave blank to disable slow warnings.
                </p>
              </div>

              <div>
                <label
                  htmlFor="retention-days"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Check History Retention
                </label>
                <select
                  id="retention-days"
                  value={form.retentionDays}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      retentionDays: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {RETENTION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Notifications & Alerting */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Bell size={19} className="text-blue-600" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Notification Preferences
                </h2>
                <p className="text-xs text-slate-500">
                  Configure email alert recipients and incident trigger events.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <label
                htmlFor="email-alerts-enabled"
                className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Enable Email Notifications
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Send alerts when monitored services change status.
                  </p>
                </div>
                <input
                  id="email-alerts-enabled"
                  type="checkbox"
                  checked={form.emailAlertsEnabled}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      emailAlertsEnabled: e.target.checked,
                    }))
                  }
                  className="h-5 w-5 accent-blue-600"
                />
              </label>

              <div>
                <label
                  htmlFor="alert-email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Alert Recipient Email
                </label>
                <input
                  id="alert-email"
                  type="email"
                  maxLength={254}
                  required={form.emailAlertsEnabled}
                  value={form.alertEmail}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      alertEmail: e.target.value,
                    }))
                  }
                  placeholder="alerts@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  htmlFor="notify-down"
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <span className="text-sm font-medium text-slate-700">
                    Notify when endpoint goes Down
                  </span>
                  <input
                    id="notify-down"
                    type="checkbox"
                    checked={form.notifyOnDown}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        notifyOnDown: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>

                <label
                  htmlFor="notify-recovery"
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <span className="text-sm font-medium text-slate-700">
                    Notify when endpoint Recovers
                  </span>
                  <input
                    id="notify-recovery"
                    type="checkbox"
                    checked={form.notifyOnRecovery}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        notifyOnRecovery: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* Maintenance Window */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Wrench size={19} className="text-amber-600" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Maintenance Mode
                </h2>
                <p className="text-xs text-slate-500">
                  Suppress incident alerts during planned infrastructure
                  maintenance.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <label
                htmlFor="maintenance-mode"
                className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Active Maintenance Window
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    When enabled, alerts are suppressed while maintenance is in
                    progress.
                  </p>
                </div>
                <input
                  id="maintenance-mode"
                  type="checkbox"
                  checked={form.maintenanceMode}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      maintenanceMode: e.target.checked,
                    }))
                  }
                  className="h-5 w-5 accent-amber-600"
                />
              </label>

              <Activity mode={form.maintenanceMode ? "visible" : "hidden"}>
                <div>
                  <label
                    htmlFor="maintenance-message"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Maintenance Notice
                  </label>
                  <textarea
                    id="maintenance-message"
                    rows={3}
                    maxLength={300}
                    value={form.maintenanceMessage}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        maintenanceMessage: e.target.value,
                      }))
                    }
                    placeholder="Scheduled database upgrade in progress..."
                    className="w-full resize-none rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                  <p className="mt-1 text-right text-xs text-slate-400">
                    {form.maintenanceMessage.length}/300
                  </p>
                </div>
              </Activity>
            </div>
          </section>

          {/* System & Security Diagnostics */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <ShieldCheck size={19} className="text-emerald-600" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  System &amp; Security Overview
                </h2>
                <p className="text-xs text-slate-500">
                  Live runtime configuration status for database, cron, and SSRF
                  guards.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Database size={15} />
                  Database
                </div>
                <p
                  className={`mt-2 text-sm font-semibold ${
                    systemStatus.dbConnected
                      ? "text-emerald-700"
                      : "text-red-700"
                  }`}
                >
                  {systemStatus.dbConnected ? "Connected" : "Disconnected"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Clock3 size={15} />
                  Cron Secret
                </div>
                <p
                  className={`mt-2 text-sm font-semibold ${
                    systemStatus.cronConfigured
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  {systemStatus.cronConfigured
                    ? "Configured (POST /api/cron/monitor-check)"
                    : "CRON_SECRET missing"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <ShieldCheck size={15} />
                  SSRF Protection
                </div>
                <p className="mt-2 text-sm font-semibold text-emerald-700">
                  Active (Pinned IP + Private IP Block)
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
              <Link
                href="/admin/projects"
                className="font-semibold text-blue-600 hover:underline"
              >
                Manage All Projects →
              </Link>
              <Link
                href="/admin/monitors"
                className="font-semibold text-blue-600 hover:underline"
              >
                Manage All Monitors →
              </Link>
            </div>
          </section>

          {/* Actions */}
          <div className="flex flex-col-reverse justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw size={15} />
              Restore Defaults
            </button>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              {form.updatedAt && (
                <span className="text-xs text-slate-400">
                  Last saved: {formatSettingsUpdatedAt(form.updatedAt)}
                </span>
              )}

              <button
                type="submit"
                disabled={saving || !form.workspaceName.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white! transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Save Settings
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
