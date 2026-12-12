"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FolderKanban,
  RefreshCw,
  Server,
  ShieldAlert,
  Users,
} from "lucide-react";
import type { AdminOverviewData } from "@/lib/queries/admin";

const ADMIN_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatAdminDate(value: string | null): string {
  if (!value) {
    return "Never";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }

  return ADMIN_DATE_TIME_FORMATTER.format(parsed);
}

interface AdminOverviewClientProps {
  initialData: AdminOverviewData;
  hideHeader?: boolean;
}

/**
 * Interactive client view for the Admin Overview dashboard with SSR-preloaded telemetry.
 */
export default function AdminOverviewClient({
  initialData,
  hideHeader = false,
}: AdminOverviewClientProps) {
  const [data, setData] = useState<AdminOverviewData>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function handleRefresh() {
    setError("");
    setRefreshing(true);

    try {
      const response = await fetch("/api/admin/overview", {
        cache: "no-store",
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: AdminOverviewData;
      };

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Failed to refresh overview.");
      }

      setData(result.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to refresh overview.",
      );
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-6">
      {!hideHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Platform Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              System health, account activity, and global monitor telemetry for{" "}
              <span className="font-medium text-slate-700">
                {data.system.workspaceName}
              </span>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Workspace:{" "}
            <span className="font-semibold text-slate-700">
              {data.system.workspaceName}
            </span>
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {(data.system.maintenanceMode ||
        data.projects.unassigned > 0 ||
        data.monitors.down > 0) && (
        <div className="space-y-3">
          {data.system.maintenanceMode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  size={18}
                  className="mt-0.5 shrink-0 text-amber-600"
                />
                <div>
                  <p className="font-semibold">Maintenance Mode Active</p>
                  <p className="text-xs text-amber-800">
                    {data.system.maintenanceMessage ||
                      "Platform maintenance mode is currently enabled."}
                  </p>
                </div>
              </div>
              <Link
                href="/admin/settings"
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                Manage Settings
              </Link>
            </div>
          )}

          {data.projects.unassigned > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
              <div className="flex items-center gap-2.5">
                <AlertTriangle
                  size={18}
                  className="shrink-0 text-amber-600"
                />
                <span>
                  <span className="font-semibold">
                    {data.projects.unassigned}
                  </span>{" "}
                  unassigned{" "}
                  {data.projects.unassigned === 1
                    ? "project needs"
                    : "projects need"}{" "}
                  an owner assignment.
                </span>
              </div>
              <Link
                href="/admin/projects?owner=unassigned"
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                Review Projects
              </Link>
            </div>
          )}

          {data.monitors.down > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <div className="flex items-center gap-2.5">
                <AlertTriangle size={18} className="shrink-0 text-red-600" />
                <span>
                  <span className="font-semibold">{data.monitors.down}</span>{" "}
                  {data.monitors.down === 1 ? "monitor is" : "monitors are"}{" "}
                  currently reporting down status.
                </span>
              </div>
              <Link
                href="/admin/monitors?status=down"
                className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
              >
                Inspect Down Monitors
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/admin/users"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Users
            </span>
            <span className="rounded-xl bg-blue-50 p-2 text-blue-600">
              <Users size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {data.users.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.users.admins} admins · {data.users.clients} clients ·{" "}
            {data.users.disabled} disabled
          </p>
        </Link>

        <Link
          href="/admin/projects"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Projects
            </span>
            <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
              <FolderKanban size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {data.projects.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.projects.active} active · {data.projects.unassigned} unassigned
          </p>
        </Link>

        <Link
          href="/admin/monitors"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Monitors
            </span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <Activity size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {data.monitors.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.monitors.operational} up · {data.monitors.down} down ·{" "}
            {data.monitors.paused} paused
          </p>
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              24h Check Success
            </span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {data.checksLast24h.uptimePercentage !== null
              ? `${data.checksLast24h.uptimePercentage.toFixed(1)}%`
              : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.checksLast24h.totalChecks} checks ·{" "}
            {data.checksLast24h.failedChecks} failed · {data.incidents.open}{" "}
            open incidents
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Server size={17} className="text-slate-600" />
              <h2 className="text-sm font-bold text-slate-900">
                System & Cron Status
              </h2>
            </div>
            <Link
              href="/admin/settings"
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Configure
            </Link>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Workspace Name</dt>
              <dd className="font-medium text-slate-900">
                {data.system.workspaceName}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Maintenance Mode</dt>
              <dd>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    data.system.maintenanceMode
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {data.system.maintenanceMode ? "Enabled" : "Disabled"}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Cron Secret</dt>
              <dd>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    data.system.cronConfigured
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {data.system.cronConfigured ? "Configured" : "Not Configured"}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Cron Execution Lock</dt>
              <dd className="text-right text-slate-700">
                {data.system.cronLockActive ? (
                  <span className="font-medium text-blue-700">
                    Locked until {formatAdminDate(data.system.cronLockExpiresAt)}
                  </span>
                ) : (
                  <span className="text-slate-500">Idle</span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Incidents (Open / Total)</dt>
              <dd className="font-medium text-slate-900">
                {data.incidents.open} / {data.incidents.total}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Users size={17} className="text-slate-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Recent Accounts
              </h2>
            </div>
            <Link
              href="/admin/users"
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View All
            </Link>
          </div>

          {data.recentUsers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No accounts found.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.recentUsers.map((account) => (
                <div
                  key={account.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {account.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {account.email}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        account.role === "admin"
                          ? "bg-purple-100 text-purple-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {account.role}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        account.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {account.isActive ? "Active" : "Disabled"}
                    </span>
                    <span className="hidden text-xs text-slate-400 sm:inline">
                      {formatAdminDate(account.lastLoginAt ?? account.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
