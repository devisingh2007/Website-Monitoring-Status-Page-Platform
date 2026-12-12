import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import NewIncidentClient from "@/components/incidents/NewIncidentClient";

export const metadata: Metadata = {
  title: "Create Incident",
  description: "Report a new incident and attach timeline tracking.",
};
import { requirePageUser } from "@/lib/auth/guards";
import { getMonitorsList, MAX_MONITORS_LIMIT } from "@/lib/queries/monitors";

type NewIncidentSearchParams = Promise<{ monitorId?: string | string[] }>;

async function NewIncidentContent({
  searchParams,
}: {
  searchParams: NewIncidentSearchParams;
}) {
  const [user, resolvedSearchParams] = await Promise.all([
    requirePageUser("client"),
    searchParams,
  ]);
  const { data: monitors } = await getMonitorsList(user, {
    limit: MAX_MONITORS_LIMIT,
  });

  const monitorOptions = monitors.map((m) => ({
    _id: m._id,
    name: m.name,
    url: m.url,
    type: m.type,
    status: m.status,
  }));

  const rawMonitorId = resolvedSearchParams.monitorId;
  const selectedMonitorId =
    typeof rawMonitorId === "string"
      ? rawMonitorId
      : Array.isArray(rawMonitorId) && rawMonitorId.length > 0
        ? rawMonitorId[0]
        : "";

  return (
    <NewIncidentClient
      initialMonitors={monitorOptions}
      initialMonitorId={selectedMonitorId}
    />
  );
}

export default function NewIncidentPage({
  searchParams,
}: {
  searchParams: NewIncidentSearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin" />
          Loading monitors...
        </div>
      }
    >
      <NewIncidentContent searchParams={searchParams} />
    </Suspense>
  );
}
