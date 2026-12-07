"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Save,
  ShieldAlert,
} from "lucide-react";
import type { IncidentSeverity, IncidentStatus } from "@/types/incident";

interface MonitorOption {
  _id: string;
  name: string;
  url: string;
  type: "website" | "api";
  status: string;
}

const SEVERITY_OPTIONS: Array<{
  value: IncidentSeverity;
  label: string;
  hint: string;
  activeClass: string;
}> = [
  {
    value: "minor",
    label: "Minor",
    hint: "Low impact or partial slowdown",
    activeClass: "border-slate-500 bg-slate-50 text-slate-900",
  },
  {
    value: "major",
    label: "Major",
    hint: "Core feature degraded",
    activeClass: "border-orange-500 bg-orange-50 text-orange-800",
  },
  {
    value: "critical",
    label: "Critical",
    hint: "Complete outage or severe failure",
    activeClass: "border-red-500 bg-red-50 text-red-800",
  },
];

const STATUS_OPTIONS: Array<{ value: IncidentStatus; label: string }> = [
  { value: "investigating", label: "Investigating" },
  { value: "identified", label: "Identified" },
  { value: "monitoring", label: "Monitoring" },
  { value: "resolved", label: "Resolved" },
];

export default function NewIncidentPage() {
  const router = useRouter();

  const [monitors, setMonitors] = useState<MonitorOption[]>([]);
  const [loadingMonitors, setLoadingMonitors] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [monitorId, setMonitorId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<IncidentSeverity>("major");
  const [status, setStatus] = useState<IncidentStatus>("investigating");

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    fetch("/api/monitors", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok || !result.success) {
          throw new Error(result.message || "Failed to load monitors");
        }
        return (Array.isArray(result.data) ? result.data : []) as MonitorOption[];
      })
      .then((data) => {
        if (!isCurrent) return;
        setMonitors(data);
        const preselected = new URLSearchParams(window.location.search).get(
          "monitorId",
        );
        if (preselected && data.some((m) => m._id === preselected)) {
          setMonitorId(preselected);
        }
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load monitors");
      })
      .finally(() => {
        if (isCurrent) setLoadingMonitors(false);
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError("");

      const response = await fetch("/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          monitorId,
          title: title.trim(),
          description: description.trim(),
          severity,
          status,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.data?._id) {
        throw new Error(result.message || "Failed to create incident");
      }

      router.push(`/incidents/${result.data._id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/incidents"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Back to Incidents
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-red-50 p-3 text-red-600">
            <ShieldAlert size={25} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Create Manual Incident
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Report an outage, partial degradation, or planned maintenance event.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {/* Affected Monitor */}
        <div>
          <label
            htmlFor="incident-monitor"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Affected Monitor <span className="text-red-500">*</span>
          </label>
          <select
            id="incident-monitor"
            required
            disabled={loadingMonitors}
            value={monitorId}
            onChange={(e) => setMonitorId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
          >
            <option value="">
              {loadingMonitors ? "Loading monitors..." : "Select a monitor"}
            </option>
            {monitors.map((monitor) => (
              <option key={monitor._id} value={monitor._id}>
                {monitor.name} ({monitor.url})
              </option>
            ))}
          </select>
          {!loadingMonitors && monitors.length === 0 && (
            <p className="mt-2 text-xs text-amber-600">
              No monitors available. Create a monitor first before reporting an incident.
            </p>
          )}
        </div>

        {/* Title */}
        <div>
          <label
            htmlFor="incident-title"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Incident Title <span className="text-red-500">*</span>
          </label>
          <input
            id="incident-title"
            type="text"
            required
            minLength={3}
            maxLength={150}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Login API returning elevated 500 errors"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="incident-description"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Description <span className="text-red-500">*</span>
          </label>
          <textarea
            id="incident-description"
            required
            minLength={3}
            maxLength={1000}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain what users are experiencing and what is being investigated..."
            className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <p className="mt-1 text-right text-xs text-slate-400">
            {description.length}/1000 characters
          </p>
        </div>

        {/* Severity */}
        <div>
          <span className="mb-2 block text-sm font-semibold text-slate-700">
            Severity
          </span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {SEVERITY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setSeverity(option.value)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  severity === option.value
                    ? option.activeClass
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} />
                  <span className="text-sm font-semibold">{option.label}</span>
                </div>
                <p className="mt-1 text-xs opacity-80">{option.hint}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Initial Status */}
        <div>
          <label
            htmlFor="incident-status"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Initial Status
          </label>
          <select
            id="incident-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as IncidentStatus)}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-slate-500">
            Manual incidents are not auto-resolved by scheduled health checks—update or resolve them directly when fixed.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 sm:flex-row">
          <Link
            href="/incidents"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-center text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={
              submitting ||
              loadingMonitors ||
              !monitorId ||
              title.trim().length < 3 ||
              description.trim().length < 3
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold !text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Save size={16} />
                Create Incident
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
