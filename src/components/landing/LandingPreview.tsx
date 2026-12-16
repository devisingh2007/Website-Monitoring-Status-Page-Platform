"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Globe,
  Lock,
  Wrench,
} from "lucide-react";
import { PREVIEW_DATASETS, type PreviewRange } from "./landing-data";

type PreviewTab = "dashboard" | "incidents" | "status";

const TABS: Array<{ id: PreviewTab; label: string }> = [
  { id: "dashboard", label: "Workspace" },
  { id: "incidents", label: "Incidents" },
  { id: "status", label: "Public Status" },
];

const SAMPLE_MONITORS = [
  {
    name: "Marketing Website",
    type: "website",
    latency: "98 ms",
    code: "HTTP 200",
    uptime: "100%",
  },
  {
    name: "Public API Gateway",
    type: "api",
    latency: "114 ms",
    code: "HTTP 200",
    uptime: "99.98%",
  },
  {
    name: "Auth Token Service",
    type: "api",
    latency: "131 ms",
    code: "HTTP 200",
    uptime: "99.95%",
  },
];

const INCIDENT_TIMELINE = [
  {
    status: "resolved",
    time: "14:22 UTC",
    message: "Monitor recovered. Service is operational again.",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    status: "monitoring",
    time: "14:15 UTC",
    message: "Upstream gateway scaled; observing response latency.",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
  },
  {
    status: "investigating",
    time: "14:05 UTC",
    message: "Incident automatically created after 3 consecutive failures.",
    badgeClass: "bg-red-50 text-red-800 border-red-200",
  },
];

export default function LandingPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("dashboard");
  const [range, setRange] = useState<PreviewRange>("24h");
  const [maintenancePreview, setMaintenancePreview] = useState(false);

  const rangeData = PREVIEW_DATASETS[range];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/60">
      {/* Preview Chrome Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-emerald-500"
          />
          <span className="text-xs font-semibold text-slate-700">
            Interactive Platform Preview
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Workspace preview views"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
        >
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`preview-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`preview-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  selected
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panel 1: Workspace Dashboard */}
      {activeTab === "dashboard" && (
        <div
          role="tabpanel"
          id="preview-panel-dashboard"
          aria-labelledby="preview-tab-dashboard"
          className="space-y-4 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Sample Monitoring Workspace
              </p>
              <p className="text-sm font-bold text-slate-900">
                Core Production Services
              </p>
            </div>

            <div
              role="group"
              aria-label="Preview analytics range"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            >
              {(["24h", "7d", "30d"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRange(option)}
                  aria-pressed={range === option}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    range === option
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-xs font-medium text-slate-600">Uptime</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {rangeData.uptime}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-xs font-medium text-slate-600">Avg Latency</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {rangeData.avgLatency}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-xs font-medium text-slate-600">Checks</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {rangeData.checksCount}
              </p>
            </div>
          </div>

          {/* Availability & Latency Bars */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">
                Check Activity ({range})
              </span>
              <span className="text-slate-600">HTTP(S) Probe Telemetry</span>
            </div>
            <div className="grid grid-cols-6 items-end gap-2">
              {rangeData.bars.map((bar) => {
                const heightPercent = Math.max(
                  36,
                  Math.min(100, Math.round((bar.latencyMs / 150) * 100)),
                );
                return (
                  <div
                    key={bar.label}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="text-[11px] font-medium text-slate-600">
                      {bar.latencyMs}ms
                    </span>
                    <div className="flex h-16 w-full items-end rounded-md bg-slate-200/70 p-0.5">
                      <div
                        className={`w-full rounded-sm transition-all duration-300 ${
                          bar.degraded ? "bg-amber-500" : "bg-blue-600"
                        }`}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-600">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sample Monitors */}
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {SAMPLE_MONITORS.map((monitor) => (
              <div
                key={monitor.name}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <CheckCircle2 size={15} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {monitor.name}
                    </p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-600">
                      {monitor.type} · {monitor.code}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-semibold text-slate-800">
                    {monitor.latency}
                  </p>
                  <p className="text-[11px] font-medium text-emerald-700">
                    {monitor.uptime}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab Panel 2: Incident Lifecycle */}
      {activeTab === "incidents" && (
        <div
          role="tabpanel"
          id="preview-panel-incidents"
          aria-labelledby="preview-tab-incidents"
          className="space-y-4 p-5"
        >
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                size={18}
                className="mt-0.5 shrink-0 text-emerald-800"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Public API Gateway is down
                </p>
                <p className="mt-0.5 text-xs text-slate-700">
                  Auto-opened at 3 consecutive failures · Auto-resolved on
                  recovery
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              Resolved
            </span>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Incident Timeline Updates
            </p>
            {INCIDENT_TIMELINE.map((entry) => (
              <div
                key={entry.status}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${entry.badgeClass}`}
                  >
                    {entry.status}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                    <Clock3 size={12} aria-hidden="true" />
                    {entry.time}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-700">{entry.message}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Activity
                size={14}
                className="text-blue-600"
                aria-hidden="true"
              />
              Deduplicated down &amp; recovery email alerts
            </span>
            <span className="font-semibold text-blue-700">Non-blocking</span>
          </div>
        </div>
      )}

      {/* Tab Panel 3: Opt-In Public Status Page */}
      {activeTab === "status" && (
        <div
          role="tabpanel"
          id="preview-panel-status"
          aria-labelledby="preview-tab-status"
          className="space-y-4 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Globe size={14} className="text-blue-600" aria-hidden="true" />
              <span>/status/acme-cloud</span>
            </div>

            <button
              type="button"
              onClick={() => setMaintenancePreview((prev) => !prev)}
              aria-pressed={maintenancePreview}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {maintenancePreview
                ? "Show Operational State"
                : "Simulate Maintenance"}
            </button>
          </div>

          {maintenancePreview ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
              <Wrench
                size={18}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold">
                  Scheduled Maintenance Underway
                </p>
                <p className="mt-0.5 text-xs">
                  Database index maintenance in progress; automated alerts are
                  suppressed.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
              <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />
              <p className="text-sm font-bold">All Systems Operational</p>
            </div>
          )}

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {SAMPLE_MONITORS.map((service) => (
              <div
                key={service.name}
                className="flex items-center justify-between px-3.5 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    {service.name}
                  </p>
                  <p className="text-[11px] uppercase tracking-wide text-slate-600">
                    {service.type}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-600">
                    24h: {service.uptime}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Operational
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            <Lock
              size={14}
              className="shrink-0 text-slate-700"
              aria-hidden="true"
            />
            <span>
              Opt-in per project · Private endpoint URLs are never exposed
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
