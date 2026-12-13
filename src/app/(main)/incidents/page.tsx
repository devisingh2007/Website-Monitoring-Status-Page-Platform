import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import { Plus, RefreshCw, ShieldAlert } from "lucide-react";
import LinkButton from "@/components/ui/LinkButton";

export const metadata: Metadata = {
  title: "Incidents",
  description:
    "Track and resolve service incidents across monitored endpoints.",
};
import IncidentsClient from "@/components/incidents/IncidentsClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getIncidentsList } from "@/lib/queries/incidents";

type IncidentsSearchParams = Promise<{
  page?: string | string[];
  status?: string | string[];
  severity?: string | string[];
}>;

function firstParam(value?: string | string[]): string | undefined {
  return typeof value === "string"
    ? value
    : Array.isArray(value)
      ? value[0]
      : undefined;
}

async function IncidentsContent({
  searchParams,
}: {
  searchParams: IncidentsSearchParams;
}) {
  const [user, resolvedSearchParams] = await Promise.all([
    requirePageUser("client"),
    searchParams,
  ]);

  const page = Math.max(
    1,
    Number(firstParam(resolvedSearchParams.page) || 1) || 1,
  );
  const status = firstParam(resolvedSearchParams.status) || "";
  const severity = firstParam(resolvedSearchParams.severity) || "";

  const result = await getIncidentsList(user, {
    page,
    limit: 10,
    status: status || null,
    severity: severity || null,
  });

  return (
    <ViewTransition>
      <IncidentsClient
        initialIncidents={result.ok ? result.data : []}
        initialPagination={
          result.ok
            ? result.pagination
            : { total: 0, page: 1, limit: 10, totalPages: 0 }
        }
        initialStatus={status}
        initialSeverity={severity}
        initialReferenceMs={result.generatedAt}
        hideHeader
      />
    </ViewTransition>
  );
}

export default function IncidentsPage({
  searchParams,
}: {
  searchParams: IncidentsSearchParams;
}) {
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-blue-600" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Incidents
            </h1>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Monitor, investigate and manage service incidents.
          </p>
        </div>

        <LinkButton href="/incidents/new">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Incident
        </LinkButton>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center">
            <RefreshCw className="h-7 w-7 animate-spin text-blue-600" />
          </div>
        }
      >
        <IncidentsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
