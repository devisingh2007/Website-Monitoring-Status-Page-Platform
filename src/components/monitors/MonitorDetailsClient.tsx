"use client";

import { startTransition, useOptimistic, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toggleMonitorEnabledAction } from "@/app/(main)/monitors/actions";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Monitor,
  PauseCircle,
  Pencil,
  Play,
  PlayCircle,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import CheckHistory, {
  type CheckHistoryPagination,
  type MonitorCheckResult,
} from "@/components/monitors/CheckHistory";
import DeleteMonitorModal from "@/components/monitors/DeleteMonitorModal";
import MonitorConfigAndProject from "@/components/monitors/MonitorConfigAndProject";
import MonitorStatusAndMetrics from "@/components/monitors/MonitorStatusAndMetrics";
import ResponseTimeChart from "@/components/monitors/ResponseTimeChart";
import UptimeAnalytics from "@/components/monitors/UptimeAnalytics";
import type { MonitorAnalyticsPayload } from "@/lib/monitor-analytics-types";
import type { SerializedMonitorItem } from "@/lib/queries/monitors";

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

  const [syncedInitialMonitor, setSyncedInitialMonitor] =
    useState(initialMonitor);
  const [monitor, setMonitor] = useState<SerializedMonitorItem | null>(
    initialMonitor,
  );
  if (initialMonitor !== syncedInitialMonitor) {
    setSyncedInitialMonitor(initialMonitor);
    setMonitor(initialMonitor);
  }
  const [optimisticMonitor, setOptimisticMonitor] = useOptimistic(
    monitor,
    (current, next: { enabled: boolean; status: "operational" | "paused" }) =>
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
        <AlertTriangle
          className="mx-auto mb-3 text-red-500"
          size={30}
          aria-hidden="true"
        />

        <h2 className="font-semibold text-slate-900">Unable to load monitor</h2>

        <p className="mt-2 text-sm text-slate-500">
          {error || "Monitor not found"}
        </p>

        <button
          type="button"
          onClick={() => void fetchMonitorDetails()}
          disabled={refreshing}
          className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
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

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <div>
        <Link
          href="/monitors"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Monitors
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Monitor size={27} aria-hidden="true" />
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
                <ExternalLink
                  size={13}
                  className="shrink-0"
                  aria-hidden="true"
                />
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
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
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
                <PauseCircle
                  size={16}
                  className="text-amber-600"
                  aria-hidden="true"
                />
              ) : (
                <PlayCircle
                  size={16}
                  className="text-emerald-600"
                  aria-hidden="true"
                />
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
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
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
              <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle
                size={18}
                className="shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{actionFeedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setActionFeedback(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      <MonitorStatusAndMetrics monitor={activeMonitor} />

      <ResponseTimeChart
        monitorId={activeMonitor._id}
        initialAnalytics={initialAnalytics}
        refreshTrigger={checkRefreshTrigger}
      />

      <UptimeAnalytics
        monitorId={activeMonitor._id}
        initialAnalytics={initialAnalytics}
        refreshTrigger={checkRefreshTrigger}
      />

      <MonitorConfigAndProject monitor={activeMonitor}>
        <CheckHistory
          monitorId={activeMonitor._id}
          initialData={initialHistory}
          refreshTrigger={checkRefreshTrigger}
        />
      </MonitorConfigAndProject>

      {deleteDialogOpen && (
        <DeleteMonitorModal
          monitorName={activeMonitor.name}
          monitorUrl={activeMonitor.url}
          deleting={deleting}
          deleteError={deleteError}
          onClose={() => setDeleteDialogOpen(false)}
          onConfirm={() => void handleDeleteMonitor()}
        />
      )}
    </div>
  );
}
