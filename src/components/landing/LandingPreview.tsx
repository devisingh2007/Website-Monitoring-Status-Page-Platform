"use client";

import { useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Globe,
  Lock,
  Wrench,
} from "lucide-react";
import {
  PREVIEW_DATASETS,
  SAMPLE_MONITORS,
  type PreviewRange,
} from "./landing-data";

type PreviewTab = "dashboard" | "incidents" | "status";

const TABS: Array<{ id: PreviewTab; label: string }> = [
  { id: "dashboard", label: "Workspace" },
  { id: "incidents", label: "Incidents" },
  { id: "status", label: "Status" },
];

const INCIDENT_TIMELINE = [
  {
    status: "resolved",
    time: "14:22 UTC",
    message: "Monitor recovered. Service is operational again.",
    badgeClass: "bg-[#ecfdf5] text-[#065f46] border-[#a7f3d0]",
  },
  {
    status: "monitoring",
    time: "14:15 UTC",
    message: "Upstream gateway scaled; observing response latency.",
    badgeClass: "bg-[#eef4ff] text-[#1649d8] border-[#bfdbfe]",
  },
  {
    status: "investigating",
    time: "14:05 UTC",
    message: "Incident automatically created after 3 consecutive failures.",
    badgeClass: "bg-[#fef2f2] text-[#b91c1c] border-[#fecaca]",
  },
];

export default function LandingPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("dashboard");
  const [selectedMonitorId, setSelectedMonitorId] = useState(
    SAMPLE_MONITORS[1].id,
  );
  const [range, setRange] = useState<PreviewRange>("24h");
  const [maintenancePreview, setMaintenancePreview] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const rangeData = PREVIEW_DATASETS[range];
  const selectedMonitor =
    SAMPLE_MONITORS.find((item) => item.id === selectedMonitorId) ??
    SAMPLE_MONITORS[0];

  function handleTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#dce5f0] bg-white shadow-lg shadow-[#091428]/[0.06]">
      {/* Console Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce5f0] bg-[#f1f6fc] px-4 sm:px-5">
        <p className="py-3 text-xs font-semibold text-[#091326]">
          Sample Workspace — Core Production Services
        </p>

        <div
          role="tablist"
          aria-label="Workspace preview views"
          className="flex flex-nowrap items-center gap-1 overflow-x-auto"
        >
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`preview-tab-${tab.id}`}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`landing-tab min-h-11 shrink-0 whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-xs font-semibold transition ${
                  selected
                    ? "text-[#1649d8]"
                    : "text-slate-600 hover:text-[#091326]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Two-Pane Console Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Rail: Endpoints */}
        <div className="border-b border-[#dce5f0] bg-[#f6f9fc] p-4 lg:col-span-4 lg:border-b-0 lg:border-r">
          <p className="mb-2.5 text-xs font-semibold text-slate-600">
            Monitored Endpoints
          </p>
          <div className="space-y-2">
            {SAMPLE_MONITORS.map((monitor) => {
              const isSelected = monitor.id === selectedMonitor.id;
              return (
                <button
                  key={monitor.id}
                  type="button"
                  onClick={() => {
                    setSelectedMonitorId(monitor.id);
                    setActiveTab("dashboard");
                  }}
                  aria-pressed={isSelected}
                  className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition ${
                    isSelected
                      ? "border-[#1649d8] bg-white shadow-xs"
                      : "border-[#dce5f0] bg-white/85 hover:border-[#c3d1e4] hover:bg-white"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#091326]">
                      {monitor.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {monitor.type.toUpperCase()} · {monitor.code} ·{" "}
                      {monitor.latencyMs} ms
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-semibold text-[#065f46]">
                    {monitor.uptime24h}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Detail Pane */}
        <div className="p-5 sm:p-6 lg:col-span-8">
          {/* Tab Panel 1: Workspace */}
          <div
            role="tabpanel"
            id="preview-panel-dashboard"
            aria-labelledby="preview-tab-dashboard"
            tabIndex={activeTab === "dashboard" ? 0 : undefined}
            hidden={activeTab !== "dashboard"}
          >
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-base font-bold text-[#091326]">
                    {selectedMonitor.name} — Availability &amp; Latency
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {rangeData.checksCount} probes ·{" "}
                    {selectedMonitor.intervalLabel} interval ·{" "}
                    {rangeData.avgLatency} average
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Preview analytics range"
                  className="inline-flex rounded-lg border border-[#dce5f0] bg-[#f1f6fc] p-0.5"
                >
                  {(["24h", "7d", "30d"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setRange(option)}
                      aria-pressed={range === option}
                      className={`min-h-8 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                        range === option
                          ? "bg-white text-[#1649d8] shadow-xs"
                          : "text-slate-600 hover:text-[#091326]"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 border-y border-[#dce5f0] py-3.5">
                <div>
                  <p className="text-xs font-medium text-slate-600">Uptime</p>
                  <p className="mt-0.5 text-lg font-bold text-[#091326]">
                    {rangeData.uptime}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-600">
                    Avg Latency
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-[#091326]">
                    {rangeData.avgLatency}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-600">Checks</p>
                  <p className="mt-0.5 text-lg font-bold text-[#091326]">
                    {rangeData.checksCount}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-[#dce5f0] bg-[#f6f9fc] p-4">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#091326]">
                    Check Activity ({range})
                  </span>
                  <span className="font-medium text-[#0e7490]">
                    HTTP(S) Probe Telemetry
                  </span>
                </div>
                <div className="grid grid-cols-6 items-end gap-2.5">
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
                        <div className="flex h-20 w-full items-end rounded-sm bg-[#dce5f0]/75 p-0.5">
                          <div
                            className={`w-full rounded-xs transition-all duration-200 ${
                              bar.degraded ? "bg-amber-500" : "bg-[#1649d8]"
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
            </div>
          </div>

          {/* Tab Panel 2: Incidents */}
          <div
            role="tabpanel"
            id="preview-panel-incidents"
            aria-labelledby="preview-tab-incidents"
            tabIndex={activeTab === "incidents" ? 0 : undefined}
            hidden={activeTab !== "incidents"}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5]/75 p-3.5">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    size={18}
                    className="mt-0.5 shrink-0 text-[#065f46]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#091326]">
                      Public API Gateway is down
                    </p>
                    <p className="mt-0.5 text-xs text-slate-700">
                      Auto-opened at 3 consecutive failures · Auto-resolved on
                      recovery
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-md border border-[#a7f3d0] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#065f46]">
                  Resolved
                </span>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#091326]">
                  Incident Timeline Updates
                </p>
                {INCIDENT_TIMELINE.map((entry) => (
                  <div
                    key={entry.status}
                    className="rounded-lg border border-[#dce5f0] bg-[#f6f9fc] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${entry.badgeClass}`}
                      >
                        {entry.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                        <Clock3 size={12} aria-hidden="true" />
                        {entry.time}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-700">
                      {entry.message}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#dce5f0] bg-[#f1f6fc] px-3.5 py-2.5 text-xs text-slate-700">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Activity
                    size={14}
                    className="text-[#0e7490]"
                    aria-hidden="true"
                  />
                  Deduplicated down &amp; recovery email alerts
                </span>
                <span className="font-semibold text-[#0e7490]">
                  Non-blocking
                </span>
              </div>
            </div>
          </div>

          {/* Tab Panel 3: Public Status */}
          <div
            role="tabpanel"
            id="preview-panel-status"
            aria-labelledby="preview-tab-status"
            tabIndex={activeTab === "status" ? 0 : undefined}
            hidden={activeTab !== "status"}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#dce5f0] bg-[#f1f6fc] px-3.5 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#091326]">
                  <Globe
                    size={14}
                    className="text-[#0e7490]"
                    aria-hidden="true"
                  />
                  <span>/status/acme-cloud</span>
                </div>

                <button
                  type="button"
                  onClick={() => setMaintenancePreview((prev) => !prev)}
                  aria-pressed={maintenancePreview}
                  className="min-h-8 rounded-md border border-[#c3d1e4] bg-white px-2.5 py-1 text-xs font-semibold text-[#091326] transition hover:bg-[#f6f9fc]"
                >
                  {maintenancePreview
                    ? "Show Operational State"
                    : "Simulate Maintenance"}
                </button>
              </div>

              {maintenancePreview ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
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
                      Database index maintenance in progress; automated alerts
                      are suppressed.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] p-3.5 text-[#065f46]">
                  <CheckCircle2
                    size={18}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-bold">All Systems Operational</p>
                </div>
              )}

              <div className="divide-y divide-[#e8eef6] rounded-lg border border-[#dce5f0]">
                {SAMPLE_MONITORS.map((service) => (
                  <div
                    key={service.id}
                    className="flex items-center justify-between px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#091326]">
                        {service.name}
                      </p>
                      <p className="text-[11px] uppercase tracking-wide text-slate-600">
                        {service.type}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-slate-600">
                        24h: {service.uptime24h}
                      </span>
                      <span className="rounded-md bg-[#ecfdf5] px-2.5 py-0.5 text-xs font-semibold text-[#065f46]">
                        Operational
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-[#dce5f0] bg-[#f1f6fc] px-3.5 py-2.5 text-xs text-slate-700">
                <Lock
                  size={14}
                  className="shrink-0 text-[#0e7490]"
                  aria-hidden="true"
                />
                <span>
                  Opt-in per project · Private endpoint URLs are never exposed
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
