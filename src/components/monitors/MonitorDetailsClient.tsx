"use client";

import { startTransition, useOptimistic, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toggleMonitorEnabledAction } from "@/app/(main)/monitors/actions";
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
import Modal from "@/components/ui/Modal";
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
  const [optimisticMonitor, setOptimisticMonitor] = useOptimistic(
    monitor,
    (
      current,
      next: { enabled: boolean; status: "operational" | "paused" },
    ) =>
      current
        ? {
            ...current,
            enabled: next.enabled,
            status: next.status,
          }
        : current,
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

  function handleTogglePause() {
    if (!optimisticMonitor || togglingStatus) return;

    const nextEnabled = !optimisticMonitor.enabled;
    const nextStatus: "operational" | "paused" = nextEnabled
      ? "operational"
      : "paused";

    setTogglingStatus(true);
    setActionFeedback(null);

    startTransition(async () => {
      setOptimisticMonitor({ enabled: nextEnabled, status: nextStatus });

      try {
        const result = await toggleMonitorEnabledAction(monitorId, nextEnabled);
        if (!result.ok) {
          throw new Error(result.message);
        }

        setMonitor((prev) =>
          prev
            ? {
                ...prev,
                enabled: result.enabled,
                status: result.status,
                ...(result.enabled ? { failureCount: 0 } : {}),
              }
            : prev,
        );
        setActionFeedback({
          type: "success",
          message: nextEnabled
            ? "Monitoring resumed. Status set to operational."
            : "Monitoring paused.",
        });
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
    });
  }

  if (error || !optimisticMonitor) {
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

  const activeMonitor = optimisticMonitor;
  const projectId = getProjectId(activeMonitor.projectId);

  const configuration = [
    {
      label: "Monitor Type",
      value: activeMonitor.type.toUpperCase(),
    },
    {
      label: "Check Interval",
      value: `${activeMonitor.interval / 60} minutes`,
    },
    {
      label: "Request Timeout",
      value: `${activeMonitor.timeout / 1000} seconds`,
    },
    {
      label: "Failure Count",
      value: String(activeMonitor.failureCount),
    },
    {
      label: "Monitoring Enabled",
      value: activeMonitor.enabled ? "Yes" : "No",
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
                {activeMonitor.name}
              </h1>

              <a
                href={activeMonitor.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-sm text-slate-500 hover:text-blue-600"
              >
                <span className="truncate">{activeMonitor.url}</span>
                <ExternalLink size={13} className="shrink-0" />
              </a>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleRunCheckNow()}
              disabled={!activeMonitor.enabled || checking || togglingStatus}
              title={
                activeMonitor.enabled
                  ? "Run an immediate health check"
                  : "Resume monitoring to run a manual check"
              }
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {checking ? (
                <Loader2
                  size={16}
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Play size={16} aria-hidden="true" />
              )}
              {checking ? "Checking..." : "Check Now"}
            </button>

            <button
              type="button"
              onClick={handleTogglePause}
              disabled={togglingStatus || checking}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {togglingStatus ? (
                <Loader2
                  size={16}
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : activeMonitor.enabled ? (
                <PauseCircle size={16} className="text-amber-600" aria-hidden="true" />
              ) : (
                <PlayCircle size={16} className="text-emerald-600" aria-hidden="true" />
              )}
              {activeMonitor.enabled ? "Pause" : "Resume"}
            </button>

            <button
              type="button"
              onClick={() => void fetchMonitorDetails()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
                className={
                  refreshing ? "animate-spin motion-reduce:animate-none" : ""
                }
              />
              Refresh
            </button>

            <Link
              href={`/monitors/${activeMonitor._id}/edit`}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white hover:bg-blue-700"
            >
              <Pencil size={16} aria-hidden="true" />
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
              <Trash2 size={16} aria-hidden="true" />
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
                className={`rounded-xl p-3 ${getStatusStyle(activeMonitor.status)}`}
              >
                {getStatusIcon(activeMonitor.status)}
              </div>

              <div>
                <h2 className="text-xl font-bold capitalize text-slate-900">
                  {activeMonitor.status}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {activeMonitor.enabled
                    ? "Monitor is enabled"
                    : "Monitor is disabled"}
                </p>
              </div>
            </div>
          </div>

          <span
            className={`inline-flex w-fit items-center rounded-full px-4 py-2 text-sm font-semibold capitalize ${getStatusStyle(
              activeMonitor.status,
            )}`}
          >
            {activeMonitor.status}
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
            {activeMonitor.lastResponseTime !== null
              ? `${activeMonitor.lastResponseTime} ms`
              : "N/A"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Last Checked</p>
            <Clock className="text-blue-600" size={21} />
          </div>

          <p className="mt-4 text-lg font-bold text-slate-900">
            {activeMonitor.lastCheckedAt
              ? formatMonitorDate(activeMonitor.lastCheckedAt)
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
            {activeMonitor.enabled
              ? formatMonitorDate(activeMonitor.nextCheckAt)
              : "Disabled"}
          </p>
        </div>
      </section>

      {/* Response Time Analytics */}
      <ResponseTimeChart
        monitorId={activeMonitor._id}
        initialAnalytics={initialAnalytics}
        refreshTrigger={checkRefreshTrigger}
      />

      {/* Uptime Analytics */}
      <UptimeAnalytics
        monitorId={activeMonitor._id}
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
          {activeMonitor.expectedStatusCodes.map((code) => (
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
              {getProjectName(activeMonitor.projectId)}
            </p>

            {typeof activeMonitor.projectId === "object" && (
              <p className="mt-1 text-sm text-slate-500">
                {activeMonitor.projectId.slug}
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
        monitorId={activeMonitor._id}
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
              {formatMonitorDate(activeMonitor.createdAt)}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Last Updated</p>
            <p className="mt-1 text-sm text-slate-700">
              {formatMonitorDate(activeMonitor.updatedAt)}
            </p>
          </div>
        </div>
      </section>

      {deleteDialogOpen && (
        <Modal
          onClose={() => setDeleteDialogOpen(false)}
          titleId="delete-monitor-dialog-title"
          zIndexClassName="z-[100]"
          closeDisabled={deleting}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-red-50 p-3 text-red-600">
                <Trash2 size={22} aria-hidden="true" />
              </div>

              <h2
                id="delete-monitor-dialog-title"
                className="text-lg font-bold text-slate-900"
              >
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
              <X size={19} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 rounded-lg border border-red-100 bg-red-50 p-4">
            <p className="text-sm text-red-800">
              You are about to permanently delete:
            </p>

            <p className="mt-2 font-semibold text-red-900">
              {activeMonitor.name}
            </p>

            <p className="mt-1 break-all text-xs text-red-700">
              {activeMonitor.url}
            </p>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">
            All associated check results, incidents and incident histories
            will also be permanently deleted.
          </p>

          {deleteError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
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
                  <Loader2
                    size={16}
                    className="animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 size={16} aria-hidden="true" />
                  Delete Permanently
                </>
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
