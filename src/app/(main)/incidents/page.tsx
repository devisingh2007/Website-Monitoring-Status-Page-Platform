import { Suspense } from "react";
import { RefreshCw } from "lucide-react";
import IncidentsClient from "@/components/incidents/IncidentsClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getIncidentsList } from "@/lib/queries/incidents";

async function IncidentsContent() {
  const user = await requirePageUser("client");
  const result = await getIncidentsList(user, { page: 1, limit: 10 });

  return (
    <IncidentsClient
      initialIncidents={result.ok ? result.data : []}
      initialPagination={
        result.ok
          ? result.pagination
          : { total: 0, page: 1, limit: 10, totalPages: 0 }
      }
      initialReferenceMs={result.generatedAt}
    />
  );
}

export default function IncidentsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <RefreshCw className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      }
    >
      <IncidentsContent />
    </Suspense>
  );
}
