import { Suspense } from "react";
import AnalyticsPageSkeleton from "@/components/analytics/AnalyticsPageSkeleton";
import AnalyticsResponseTimeClient from "@/components/analytics/views/AnalyticsResponseTimeClient";
import {
  type AnalyticsSearchParamsPromise,
  loadAnalyticsPageInitialState,
} from "@/lib/queries/analytics-page";

async function AnalyticsResponseTimeContent({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  const { filterKey, ...initialState } =
    await loadAnalyticsPageInitialState(searchParams);

  return <AnalyticsResponseTimeClient key={filterKey} {...initialState} />;
}

export default function ResponseTimeAnalyticsPage({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  return (
    <Suspense fallback={<AnalyticsPageSkeleton />}>
      <AnalyticsResponseTimeContent searchParams={searchParams} />
    </Suspense>
  );
}
