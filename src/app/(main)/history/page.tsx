import { Suspense } from "react";
import { RefreshCw } from "lucide-react";
import HistoryClient from "@/components/history/HistoryClient";
import { requirePageUser } from "@/lib/auth/guards";
import { getCheckHistoryData } from "@/lib/queries/history";

async function HistoryContent() {
  const user = await requirePageUser("client");
  const result = await getCheckHistoryData(user, {
    page: 1,
    limit: 25,
    range: "7d",
  });

  const initialHistory = result.ok
    ? {
        data: result.data,
        monitors: result.monitors,
        pagination: result.pagination,
        summary: result.summary,
      }
    : {
        data: [],
        monitors: [],
        pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
        summary: {
          total: 0,
          successes: 0,
          failures: 0,
          averageResponseTime: null,
        },
      };

  return (
    <HistoryClient
      initialHistory={initialHistory}
      initialReferenceMs={result.generatedAt}
    />
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <RefreshCw className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
