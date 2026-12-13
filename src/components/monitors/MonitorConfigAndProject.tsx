import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  Monitor,
} from "lucide-react";
import { formatDateTimeSeconds } from "@/lib/format";
import type {
  SerializedMonitorItem,
  SerializedMonitorProject,
} from "@/lib/queries/monitors";

function getProjectName(projectId: SerializedMonitorProject | string) {
  return typeof projectId === "object"
    ? (projectId?.name ?? "Unknown Project")
    : "Project information unavailable";
}

function getProjectId(projectId: SerializedMonitorProject | string) {
  return typeof projectId === "object" ? projectId?._id : projectId;
}

export default function MonitorConfigAndProject({
  monitor,
  children,
}: {
  monitor: SerializedMonitorItem;
  children?: React.ReactNode;
}) {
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
    <>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Monitor size={20} className="text-blue-600" aria-hidden="true" />
          <h2 className="font-semibold text-slate-900">
            Monitor Configuration
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {configuration.map((item) => (
            <div key={item.label} className="border-b border-slate-100 pb-4">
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

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <CheckCircle2
            size={20}
            className="text-blue-600"
            aria-hidden="true"
          />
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

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <FolderKanban
            size={20}
            className="text-blue-600"
            aria-hidden="true"
          />
          <h2 className="font-semibold text-slate-900">Associated Project</h2>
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
              <ExternalLink size={14} aria-hidden="true" />
            </Link>
          )}
        </div>
      </section>

      {children}

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Record Information</h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-400">Created At</p>
            <p className="mt-1 text-sm text-slate-700">
              {monitor.createdAt
                ? formatDateTimeSeconds(monitor.createdAt)
                : "—"}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Last Updated</p>
            <p className="mt-1 text-sm text-slate-700">
              {monitor.updatedAt
                ? formatDateTimeSeconds(monitor.updatedAt)
                : "—"}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
