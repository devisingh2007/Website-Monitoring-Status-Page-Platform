import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Edit Monitor",
  description: "Update monitor target URL, interval, timeout, and status code rules.",
};
import EditMonitorClient from "@/components/monitors/EditMonitorClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getMonitorDetails } from "@/lib/queries/monitors";

async function EditMonitorContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [user, { id }] = await Promise.all([
    requirePageUser("client"),
    params,
  ]);
  const result = await getMonitorDetails(user, id);

  if (!result.ok) {
    notFound();
  }

  return (
    <EditMonitorClient
      monitorId={id}
      initialMonitor={result.data}
    />
  );
}

export default function EditMonitorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center">
          <Loader2 className="animate-spin text-blue-600" size={24} />
        </div>
      }
    >
      <EditMonitorContent params={params} />
    </Suspense>
  );
}
