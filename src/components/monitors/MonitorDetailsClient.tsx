"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderKanban,
  Loader2,
  Monitor,
  PauseCircle,
  Pencil,
  Play,
  PlayCircle,
  RefreshCw,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import CheckHistory, {
  type CheckHistoryPagination,
  type MonitorCheckResult,
} from "@/components/monitors/CheckHistory";
import ResponseTimeChart from "@/components/monitors/ResponseTimeChart";
import UptimeAnalytics from "@/components/monitors/UptimeAnalytics";
import type { MonitorAnalyticsPayload } from "@/lib/monitor-analytics-types";
import type {
  SerializedMonitorItem,
  SerializedMonitorProject,
} from "@/lib/queries/monitors";

type MonitorStatus = "operational" | "down" | "paused";

const MONITOR_DETAIL_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function formatMonitorDate(value: string | null | undefined) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : MONITOR_DETAIL_DATE_FORMATTER.format(parsed);
}

function getProjectName(projectId: SerializedMonitorProject | string) {
  return typeof projectId === "object"
    ? projectId?.name ?? "Unknown Project"
    : "Project information unavailable";
}

function getProjectId(projectId: SerializedMonitorProject | string) {
  return typeof projectId === "object" ? projectId?._id : projectId;
}

function getStatusStyle(status: MonitorStatus) {
  switch (status) {
    case "operational":
      return "bg-emerald-50 text-emerald-700";

    case "down":
      return "bg-red-50 text-red-700";

    case "paused":
      return "bg-amber-50 text-amber-700";
  }
}

function getStatusIcon(status: MonitorStatus) {
  switch (status) {
    case "operational":
      return <CheckCircle2 size={22} />;

    case "down":
      return <AlertTriangle size={22} />;

    case "paused":
      return <PauseCircle size={22} />;
  }
}

interface MonitorDetailsClientProps {
  monitorId: string;
  initialMonitor: SerializedMonitorItem | null;
  initialAnalytics?: MonitorAnalyticsPayload;
  initialHistory?: {
    data: MonitorCheckResult[];
    pagination: CheckHistoryPagination;
  };
  initialError?: string;
}

export default function MonitorDetailsClient({
  monitorId,
  initialMonitor,
  initialAnalytics,
  initialHistory,
  initialError = "",
}: MonitorDetailsClientProps) {
  const router = useRouter();

  const [monitor, setMonitor] = useState<SerializedMonitorItem | null>(
    initialMonitor,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(initialError);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [checking, setChecking] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [checkRefreshTrigger, setCheckRefreshTrigger] = useState(0);

  async function fetchMonitorDetails() {
    try {
      setRefreshing(true);
      setError("");

      const response = await fetch(`/api/monitors/${monitorId}`, {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to fetch monitor details");
      }

      setMonitor(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleDeleteMonitor() {
    try {
      setDeleting(true);
      setDeleteError("");

      const response = await fetch(`/api/monitors/${monitorId}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete monitor");
      }

      setDeleteDialogOpen(false);
      router.replace("/monitors");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete monitor",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleRunCheckNow() {
    if (!monitor || !monitor.enabled || checking) return;

    try {
      setChecking(true);
      setActionFeedback(null);

      const response = await fetch(`/api/monitors/${monitorId}/check`, {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Manual check failed");
      }

      const checkResult = result.data?.checkResult;
      const isSuccess = checkResult?.status === "success";
      const statusText = checkResult?.statusCode
        ? `HTTP ${checkResult.statusCode}`
        : isSuccess
          ? "Healthy"
          : "Failed";
      const latencyText =
        checkResult?.responseTime != null
          ? ` (${checkResult.responseTime} ms)`
          : "";

      setActionFeedback({
        type: isSuccess ? "success" : "error",
        message: isSuccess
          ? `Check succeeded: ${statusText}${latencyText}.`
          : `Check failed: ${checkResult?.errorMessage || statusText}${latencyText}.`,
      });

      await fetchMonitorDetails();
      setCheckRefreshTrigger((prev) => prev + 1);
      window.dispatchEvent(new CustomEvent("argus:incidents-changed"));
    } catch (err) {
      setActionFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to run manual check",
      });
    } finally {
      setChecking(false);
    }
  }

  async function handleTogglePause() {
    if (!monitor || togglingStatus) return;

    const nextEnabled = !monitor.enabled;

    try {
      setTogglingStatus(true);
      setActionFeedback(null);

      const response = await fetch(`/api/monitors/${monitorId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ enabled: nextEnabled }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update monitor state");
      }

      setActionFeedback({
        type: "success",
        message: nextEnabled
          ? "Monitoring resumed. Status set to operational."
          : "Monitoring paused.",
      });

      await fetchMonitorDetails();
    } catch (err) {
      setActionFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to update monitor state",
      });
    } finally {
      setTogglingStatus(false);
    }
  }

  if (error || !monitor) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 text-red-500" size={30} />

        <h2 className="font-semibold text-slate-900">
          Unable to load monitor
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          {error || "Monitor not found"}
        </p>

        <button
          type="button"
          onClick={() => void fetchMonitorDetails()}
          disabled={refreshing}
          className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold !text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {refreshing ? "Loading..." : "Try Again"}
        </button>

        <div>
          <Link
            href="/monitors"
            className="mt-4 inline-block text-sm text-blue-600 hover:underline"
          >
            Back to Monitors
          </Link>
        </div>
      </div>
    );
  }

  const projectId = getProjectId(monitor.projectId);

  const configuration = [
    {
      label: "Monitor Type",
      value: monitor.type.toUpperCase(),
    },
    {
      label: "Check Interval",
      value: `${monitor.interval / 60} minutes`,
    },
    {
      label: "Request Timeout",
      value: `${monitor.timeout / 1000} seconds`,
    },
    {
      label: "Failure Count",
      value: String(monitor.failureCount),
    },
    {
      label: "Monitoring Enabled",
      value: monitor.enabled ? "Yes" : "No",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Header */}
      <div>
        <Link
          href="/monitors"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={17} />
          Back to Monitors
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Monitor size={27} />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold text-slate-900">
                {monitor.name}
              </h1>

              <a
                href={monitor.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-sm text-slate-500 hover:text-blue-600"
              >
                <span className="truncate">{monitor.url}</span>
                <ExternalLink size={13} className="shrink-0" />
              </a>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleRunCheckNow()}
              disabled={!monitor.enabled || checking || togglingStatus}
              title={
                monitor.enabled
                  ? "Run an immediate health check"
                  : "Resume monitoring to run a manual check"
              }
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {checking ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Play size={16} />
              )}
              {checking ? "Checking..." : "Check Now"}
            </button>

            <button
              type="button"
              onClick={() => void handleTogglePause()}
              disabled={togglingStatus || checking}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {togglingStatus ? (
                <Loader2 size={16} className="animate-spin" />
              ) : monitor.enabled ? (
                <PauseCircle size={16} className="text-amber-600" />
              ) : (
                <PlayCircle size={16} className="text-emerald-600" />
              )}
              {monitor.enabled ? "Pause" : "Resume"}
            </button>

            <button
              type="button"
              onClick={() => void fetchMonitorDetails()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <Link
              href={`/monitors/${monitor._id}/edit`}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-blue-700"
            >
              <Pencil size={16} />
              Edit Monitor
            </Link>

            <button
              type="button"
              onClick={() => {
                setDeleteError("");
                setDeleteDialogOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              <Trash2 size={16} />
              Delete Monitor
            </button>
          </div>
        </div>
      </div>

      {actionFeedback && (
        <div
          role={actionFeedback.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
            actionFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {actionFeedback.type === "success" ? (
              <CheckCircle2 size={18} className="shrink-0" />
            ) : (
              <AlertTriangle size={18} className="shrink-0" />
            )}
            <span>{actionFeedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setActionFeedback(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Current Status */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Current Monitor Status
            </p>

            <div className="mt-3 flex items-center gap-3">
              <div
                className={`rounded-xl p-3 ${getStatusStyle(monitor.status)}`}
              >
                {getStatusIcon(monitor.status)}
              </div>

              <div>
                <h2 className="text-xl font-bold capitalize text-slate-900">
                  {monitor.status}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {monitor.enabled
                    ? "Monitor is enabled"
                    : "Monitor is disabled"}
                </p>
              </div>
            </div>
          </div>

          <span
            className={`inline-flex w-fit items-center rounded-full px-4 py-2 text-sm font-semibold capitalize ${getStatusStyle(
              monitor.status,
            )}`}
          >
            {monitor.status}
          </span>
        </div>
      </section>

      {/* Performance Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Response Time
            </p>
            <Activity className="text-blue-600" size={21} />
          </div>

          <p className="mt-4 text-3xl font-bold text-slate-900">
            {monitor.lastResponseTime !== null
              ? `${monitor.lastResponseTime} ms`
              : "N/A"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Last Checked</p>
            <Clock className="text-blue-600" size={21} />
          </div>

          <p className="mt-4 text-lg font-bold text-slate-900">
            {monitor.lastCheckedAt
              ? formatMonitorDate(monitor.lastCheckedAt)
              : "Not checked yet"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Next Scheduled Check
            </p>
            <Timer className="text-blue-600" size={21} />
          </div>

          <p className="mt-4 text-lg font-bold text-slate-900">
            {monitor.enabled
              ? formatMonitorDate(monitor.nextCheckAt)
              : "Disabled"}
          </p>
        </div>
      </section>

      {/* Response Time Analytics */}
      <ResponseTimeChart
        monitorId={monitor._id}
        initialAnalytics={initialAnalytics}
        refreshTrigger={checkRefreshTrigger}
      />

      {/* Uptime Analytics */}
      <UptimeAnalytics
        monitorId={monitor._id}
        initialAnalytics={initialAnalytics}
        refreshTrigger={checkRefreshTrigger}
      />

      {/* Monitor Configuration */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Monitor size={20} className="text-blue-600" />

          <h2 className="font-semibold text-slate-900">
            Monitor Configuration
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {configuration.map((item) => (
            <div
              key={item.label}
              className="border-b border-slate-100 pb-4"
            >
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                {item.label}
              </p>

              <p className="mt-2 text-sm font-semibold text-slate-800">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Expected Status Codes */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={20} className="text-blue-600" />

          <h2 className="font-semibold text-slate-900">
            Expected HTTP Status Codes
          </h2>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {monitor.expectedStatusCodes.map((code) => (
            <span
              key={code}
              className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700"
            >
              {code}
            </span>
          ))}
        </div>
      </section>

      {/* Associated Project */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <FolderKanban size={20} className="text-blue-600" />

          <h2 className="font-semibold text-slate-900">
            Associated Project
          </h2>
        </div>

        <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold text-slate-900">
              {getProjectName(monitor.projectId)}
            </p>

            {typeof monitor.projectId === "object" && (
              <p className="mt-1 text-sm text-slate-500">
                {monitor.projectId.slug}
              </p>
            )}
          </div>

          {projectId && (
            <Link
              href={`/projects/${projectId}`}
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              View Project
              <ExternalLink size={14} />
            </Link>
          )}
        </div>
      </section>

      <CheckHistory
        monitorId={monitor._id}
        initialData={initialHistory}
        refreshTrigger={checkRefreshTrigger}
      />

      {/* Timestamps */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Record Information</h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-400">Created At</p>
            <p className="mt-1 text-sm text-slate-700">
              {formatMonitorDate(monitor.createdAt)}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Last Updated</p>
            <p className="mt-1 text-sm text-slate-700">
              {formatMonitorDate(monitor.updatedAt)}
            </p>
          </div>
        </div>
      </section>

      {deleteDialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-red-50 p-3 text-red-600">
                  <Trash2 size={22} />
                </div>

                <h2 className="text-lg font-bold text-slate-900">
                  Delete Monitor?
                </h2>
              </div>

              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteDialogOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-5 rounded-lg border border-red-100 bg-red-50 p-4">
              <p className="text-sm text-red-800">
                You are about to permanently delete:
              </p>

              <p className="mt-2 font-semibold text-red-900">
                {monitor.name}
              </p>

              <p className="mt-1 break-all text-xs text-red-700">
                {monitor.url}
              </p>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600">
              All associated check results, incidents and incident histories
              will also be permanently deleted.
            </p>

            {deleteError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteDialogOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDeleteMonitor()}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete Permanently
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
