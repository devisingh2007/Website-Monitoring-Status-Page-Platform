import Link from "next/link";
import { Clock3, Database, ShieldCheck } from "lucide-react";
import type { SettingsSystemInfo } from "@/lib/settings-types";

export default function SettingsSystemOverviewSection({
  systemStatus,
}: {
  systemStatus: SettingsSystemInfo;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <ShieldCheck
          size={19}
          className="text-emerald-600"
          aria-hidden="true"
        />
        <div>
          <h2 className="font-semibold text-slate-900">
            System &amp; Security Overview
          </h2>
          <p className="text-xs text-slate-500">
            Live runtime configuration status for database, cron, and SSRF
            guards.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <Database size={15} aria-hidden="true" />
            Database
          </div>
          <p
            className={`mt-2 text-sm font-semibold ${
              systemStatus.dbConnected ? "text-emerald-700" : "text-red-700"
            }`}
          >
            {systemStatus.dbConnected ? "Connected" : "Disconnected"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <Clock3 size={15} aria-hidden="true" />
            Cron Secret
          </div>
          <p
            className={`mt-2 text-sm font-semibold ${
              systemStatus.cronConfigured
                ? "text-emerald-700"
                : "text-amber-700"
            }`}
          >
            {systemStatus.cronConfigured
              ? "Configured (POST /api/cron/monitor-check)"
              : "CRON_SECRET missing"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <ShieldCheck size={15} aria-hidden="true" />
            SSRF Protection
          </div>
          <p className="mt-2 text-sm font-semibold text-emerald-700">
            Active (Pinned IP + Private IP Block)
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
        <Link
          href="/admin/projects"
          className="font-semibold text-blue-600 hover:underline"
        >
          Manage All Projects →
        </Link>
        <Link
          href="/admin/monitors"
          className="font-semibold text-blue-600 hover:underline"
        >
          Manage All Monitors →
        </Link>
      </div>
    </section>
  );
}
