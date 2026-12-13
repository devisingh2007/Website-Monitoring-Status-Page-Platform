"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
} from "lucide-react";
import { formatDateTimeSeconds } from "@/lib/format";
import ErrorBanner from "@/components/ui/ErrorBanner";
import SettingsAlertsMaintenanceSection from "@/components/settings/SettingsAlertsMaintenanceSection";
import SettingsDefaultsSections from "@/components/settings/SettingsDefaultsSections";
import SettingsSystemOverviewSection from "@/components/settings/SettingsSystemOverviewSection";
import type {
  SettingsSystemInfo,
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
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {!hideHeader ? (
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Settings size={24} aria-hidden="true" />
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
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={
                loading ? "animate-spin motion-reduce:animate-none" : ""
              }
            />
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
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={
                loading ? "animate-spin motion-reduce:animate-none" : ""
              }
            />
            Reload
          </button>
        </div>
      )}

      {error && (
        <ErrorBanner
          message={error}
          onRetry={handleReload}
          retryLabel="Retry"
        />
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />
          <p>{successMessage}</p>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6 motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <SettingsDefaultsSections
            form={form}
            statusCodesInput={statusCodesInput}
            thresholdInput={thresholdInput}
            onFormChange={setForm}
            onStatusCodesChange={setStatusCodesInput}
            onThresholdChange={setThresholdInput}
          />

          <SettingsAlertsMaintenanceSection
            form={form}
            onFormChange={setForm}
          />

          <SettingsSystemOverviewSection systemStatus={systemStatus} />

          <div className="flex flex-col-reverse justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Restore Defaults
            </button>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              {form.updatedAt && (
                <span className="text-xs text-slate-400">
                  Last saved: {formatDateTimeSeconds(form.updatedAt)}
                </span>
              )}

              <button
                type="submit"
                disabled={saving || !form.workspaceName.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2
                      size={16}
                      className="animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} aria-hidden="true" />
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
