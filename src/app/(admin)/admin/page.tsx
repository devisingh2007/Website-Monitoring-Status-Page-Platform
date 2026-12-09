"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  Loader2,
  Monitor,
  RefreshCw,
  ServerCog,
  Shield,
  Users,
  Wrench,
} from "lucide-react";

interface OverviewData {
  users: {
    total: number;
    admins: number;
    clients: number;
    active: number;
    disabled: number;
  };
  projects: {
    total: number;
    active: number;
    unassigned: number;
  };
  monitors: {
    total: number;
    operational: number;
    down: number;
    paused: number;
  };
  incidents: {
    total: number;
    open: number;
  };
  checksLast24h: {
    totalChecks: number;
    successfulChecks: number;
    failedChecks: number;
    uptimePercentage: number | null;
  };
  system: {
    cronConfigured: boolean;
    cronLockActive: boolean;
    cronLockExpiresAt: string | null;
    workspaceName: string;
    maintenanceMode: boolean;
    maintenanceMessage: string;
  };
  recentUsers: Array<{
    id: string;
    name: string;
    email: string;
    role: "admin" | "client";
    isActive: boolean;
    lastLoginAt: string | null;
    createdAt: string;
  }>;
}

interface OverviewApiResponse {
  success: boolean;
  message?: string;
  data?: OverviewData;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    fetch("/api/admin/overview", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const result = (await res.json()) as OverviewApiResponse;
        if (!res.ok || !result.success || !result.data) {
          throw new Error(result.message || "Failed to load admin overview.");
        }
        return result.data;
      })
      .then((overview) => {
        if (isCurrent) {
          setData(overview);
          setError("");
        }
      })
      .catch((err) => {
        if (isCurrent && err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
        }
      })
      .finally(() => {
        if (isCurrent) {
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [refreshKey]);

  function handleRefresh() {
    setLoading(true);
    setError("");
    setRefreshKey((prev) => prev + 1);
  }

  if (loading && !data) {
    return (
      <div className="flex min-h-72 items-center justify-center gap-2.5 text-sm text-slate-500">
        <Loader2 size={20} className="animate-spin" />
        Loading platform overview...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={15} />
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Platform Overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Monitor users, projects, global health checks, and system status.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <Link
            href="/admin/users"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Users size={16} />
            Manage Users
          </Link>
        </div>
      </div>

      {/* Warning Banners */}
      {data.projects.unassigned > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <AlertTriangle
              size={19}
              className="mt-0.5 shrink-0 text-amber-700"
            />
            <div>
              <p className="font-semibold">
                {data.projects.unassigned} unassigned legacy project(s) found
              </p>
              <p className="text-xs text-amber-800">
                Projects created before authentication do not have an owner yet.
                Assign them to a client or admin account.
              </p>
            </div>
          </div>

          <Link
            href="/admin/projects?owner=unassigned"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-800"
          >
            Assign Owners
            <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {data.system.maintenanceMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
          <div className="flex items-start gap-3">
            <Wrench size={19} className="mt-0.5 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">Maintenance Mode is Enabled</p>
              <p className="text-xs text-red-700">
                {data.system.maintenanceMessage ||
                  "Platform maintenance banner is active."}
              </p>
            </div>
          </div>

          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            Update Settings
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Users</p>
            <span className="rounded-xl bg-blue-50 p-2 text-blue-600">
              <Users size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {data.users.total}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.users.clients} clients · {data.users.admins} admins ·{" "}
            {data.users.disabled} disabled
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Projects</p>
            <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
              <FolderKanban size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {data.projects.total}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.projects.active} active · {data.projects.unassigned}{" "}
            unassigned
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Monitors</p>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <Monitor size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {data.monitors.total}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            <span className="font-medium text-emerald-700">
              {data.monitors.operational} up
            </span>{" "}
            ·{" "}
            <span
              className={
                data.monitors.down > 0 ? "font-semibold text-red-600" : ""
              }
            >
              {data.monitors.down} down
            </span>{" "}
            · {data.monitors.paused} paused
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              24h Global Uptime
            </p>
            <span className="rounded-xl bg-amber-50 p-2 text-amber-600">
              <Activity size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {data.checksLast24h.uptimePercentage !== null
              ? `${data.checksLast24h.uptimePercentage}%`
              : "N/A"}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.checksLast24h.totalChecks} checks · {data.incidents.open} open
            incidents
          </p>
        </div>
      </div>

      {/* Bottom Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* System & Cron Health */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <ServerCog size={19} className="text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">
                System &amp; Cron Status
              </h3>
            </div>
            <Link
              href="/admin/settings"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Configure →
            </Link>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Workspace Name</dt>
              <dd className="font-medium text-slate-900">
                {data.system.workspaceName}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">CRON_SECRET Status</dt>
              <dd>
                {data.system.cronConfigured ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700">
                    <CheckCircle2 size={12} />
                    Configured
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                    <AlertTriangle size={12} />
                    Missing
                  </span>
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Cron Execution Lock</dt>
              <dd>
                {data.system.cronLockActive ? (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    Running (Locked)
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    Idle
                  </span>
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Maintenance Mode</dt>
              <dd>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    data.system.maintenanceMode
                      ? "bg-red-50 text-red-700"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {data.system.maintenanceMode ? "Enabled" : "Disabled"}
                </span>
              </dd>
            </div>
          </dl>
        </section>

        {/* Recent Accounts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <Users size={19} className="text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Recent Accounts
              </h3>
            </div>
            <Link
              href="/admin/users"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              View All →
            </Link>
          </div>

          {data.recentUsers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No users found.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {data.recentUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {user.email}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        user.role === "admin"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <Shield size={10} />
                      {user.role}
                    </span>

                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        user.isActive
                          ? "bg-green-50 text-green-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {user.isActive ? "Active" : "Disabled"}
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
