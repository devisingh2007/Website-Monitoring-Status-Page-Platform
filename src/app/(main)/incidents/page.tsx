import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { Plus, RefreshCw, ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  title: "Incidents",
  description: "Track and resolve service incidents across monitored endpoints.",
};
import IncidentsClient from "@/components/incidents/IncidentsClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getIncidentsList } from "@/lib/queries/incidents";

async function IncidentsContent() {
  const user = await requirePageUser("client");
  const result = await getIncidentsList(user, { page: 1, limit: 10 });

  return (
    <ViewTransition>
      <IncidentsClient
        initialIncidents={result.ok ? result.data : []}
        initialPagination={
          result.ok
            ? result.pagination
            : { total: 0, page: 1, limit: 10, totalPages: 0 }
        }
        initialReferenceMs={result.generatedAt}
        hideHeader
      />
    </ViewTransition>
  );
}

export default function IncidentsPage() {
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

        <Link
          href="/incidents/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold !text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Create Incident
        </Link>
      </header>

      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center">
            <RefreshCw className="h-7 w-7 animate-spin text-blue-600" />
          </div>
        }
      >
        <IncidentsContent />
      </Suspense>
    </div>
  );
}
