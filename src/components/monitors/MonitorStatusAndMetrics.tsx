import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Timer,
} from "lucide-react";
import { formatDateTimeSeconds } from "@/lib/format";
import type { SerializedMonitorItem } from "@/lib/queries/monitors";

type MonitorStatus = "operational" | "down" | "paused";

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
      return <CheckCircle2 size={22} aria-hidden="true" />;
    case "down":
      return <AlertTriangle size={22} aria-hidden="true" />;
    case "paused":
      return <PauseCircle size={22} aria-hidden="true" />;
  }
}

function formatMonitorDate(value: string | null | undefined): string {
  if (!value) return "—";
  return formatDateTimeSeconds(value);
}

export default function MonitorStatusAndMetrics({
  monitor,
}: {
  monitor: SerializedMonitorItem;
}) {
  return (
    <>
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

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Response Time</p>
            <Activity className="text-blue-600" size={21} aria-hidden="true" />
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
            <Clock className="text-blue-600" size={21} aria-hidden="true" />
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
            <Timer className="text-blue-600" size={21} aria-hidden="true" />
          </div>

          <p className="mt-4 text-lg font-bold text-slate-900">
            {monitor.enabled
              ? formatMonitorDate(monitor.nextCheckAt)
              : "Disabled"}
          </p>
        </div>
      </section>
    </>
  );
}
