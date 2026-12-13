"use client";

import { Activity } from "react";
import { Bell, Wrench } from "lucide-react";
import type { WorkspaceSettings } from "@/lib/settings-types";

interface SettingsAlertsMaintenanceSectionProps {
  form: WorkspaceSettings;
  onFormChange: React.Dispatch<React.SetStateAction<WorkspaceSettings>>;
}

export default function SettingsAlertsMaintenanceSection({
  form,
  onFormChange,
}: SettingsAlertsMaintenanceSectionProps) {
  return (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Bell size={19} className="text-blue-600" aria-hidden="true" />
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
                onFormChange((prev) => ({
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
                onFormChange((prev) => ({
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
                  onFormChange((prev) => ({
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
                  onFormChange((prev) => ({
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

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Wrench size={19} className="text-amber-600" aria-hidden="true" />
          <div>
            <h2 className="font-semibold text-slate-900">Maintenance Mode</h2>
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
                onFormChange((prev) => ({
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
                  onFormChange((prev) => ({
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
    </>
  );
}
