"use client";

import { Clock3, Globe } from "lucide-react";
import type {
  SupportedTimezone,
  WorkspaceSettings,
} from "@/lib/settings-types";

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

interface SettingsDefaultsSectionsProps {
  form: WorkspaceSettings;
  statusCodesInput: string;
  thresholdInput: string;
  onFormChange: React.Dispatch<React.SetStateAction<WorkspaceSettings>>;
  onStatusCodesChange: (value: string) => void;
  onThresholdChange: (value: string) => void;
}

export default function SettingsDefaultsSections({
  form,
  statusCodesInput,
  thresholdInput,
  onFormChange,
  onStatusCodesChange,
  onThresholdChange,
}: SettingsDefaultsSectionsProps) {
  return (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Globe size={19} className="text-blue-600" aria-hidden="true" />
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
                onFormChange((prev) => ({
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
                onFormChange((prev) => ({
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

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Clock3 size={19} className="text-blue-600" aria-hidden="true" />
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
                onFormChange((prev) => ({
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
                onFormChange((prev) => ({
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
                onFormChange((prev) => ({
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
              onChange={(e) => onStatusCodesChange(e.target.value)}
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
              onChange={(e) => onThresholdChange(e.target.value)}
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
                onFormChange((prev) => ({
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
    </>
  );
}
