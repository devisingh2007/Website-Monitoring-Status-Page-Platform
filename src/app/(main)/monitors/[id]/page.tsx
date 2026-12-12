import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import MonitorDetailsClient from "@/components/monitors/MonitorDetailsClient";

export const metadata: Metadata = {
  title: "Monitor Details",
  description: "Inspect real-time uptime, response latency, and recent checks for a monitor.",
};
import { requirePageUser } from "@/lib/auth/guards";
import { getMonitorCheckResults } from "@/lib/queries/check-results";
import { getMonitorAnalytics } from "@/lib/queries/monitor-analytics";
import { getMonitorDetails } from "@/lib/queries/monitors";

async function MonitorDetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [user, { id }] = await Promise.all([
    requirePageUser("client"),
    params,
  ]);

  const detailResult = await getMonitorDetails(user, id);
  if (!detailResult.ok) {
    notFound();
  }

  const [initialAnalytics, historyResult] = await Promise.all([
    getMonitorAnalytics(id, "24h"),
    getMonitorCheckResults(user, {
      monitorId: id,
      page: 1,
      limit: 10,
      skipAccessCheck: true,
    }),
  ]);

  return (
    <MonitorDetailsClient
      monitorId={id}
      initialMonitor={detailResult.data}
      initialAnalytics={initialAnalytics}
      initialHistory={
        historyResult.ok
          ? { data: historyResult.data, pagination: historyResult.pagination }
          : undefined
      }
    />
  );
}

export default function MonitorDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <p className="text-slate-500">Loading monitor details...</p>
        </div>
      }
    >
      <MonitorDetailsContent params={params} />
    </Suspense>
  );
}
