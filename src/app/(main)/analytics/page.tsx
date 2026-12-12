import type { Metadata } from "next";
import { Suspense } from "react";
import AnalyticsPageSkeleton from "@/components/analytics/AnalyticsPageSkeleton";
import AnalyticsOverviewClient from "@/components/analytics/views/AnalyticsOverviewClient";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Reliability, uptime percentages, and latency insights.",
};
import {
  type AnalyticsSearchParamsPromise,
  loadAnalyticsPageInitialState,
} from "@/lib/queries/analytics-page";

async function AnalyticsOverviewContent({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  const { filterKey, ...initialState } =
    await loadAnalyticsPageInitialState(searchParams);

  return <AnalyticsOverviewClient key={filterKey} {...initialState} />;
}

export default function AnalyticsOverviewPage({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  return (
    <Suspense fallback={<AnalyticsPageSkeleton />}>
      <AnalyticsOverviewContent searchParams={searchParams} />
    </Suspense>
  );
}
