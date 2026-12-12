import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { RefreshCw } from "lucide-react";

export const metadata: Metadata = {
  title: "Incident Details",
  description: "Review incident status, severity, and resolution timeline updates.",
};
import IncidentDetailsClient from "@/components/incidents/IncidentDetailsClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getIncidentDetails } from "@/lib/queries/incidents";

async function IncidentDetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [user, { id }] = await Promise.all([
    requirePageUser("client"),
    params,
  ]);
  const result = await getIncidentDetails(user, id, true);

  if (!result.ok) {
    notFound();
  }

  return (
    <IncidentDetailsClient
      incidentId={id}
      initialIncident={result.incident}
      initialHistory={result.history}
      initialReferenceMs={result.generatedAt}
    />
  );
}

export default function IncidentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <IncidentDetailsContent params={params} />
    </Suspense>
  );
}
