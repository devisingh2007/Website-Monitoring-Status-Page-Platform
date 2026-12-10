import { Suspense } from "react";
import AnalyticsPageSkeleton from "@/components/analytics/AnalyticsPageSkeleton";
import AnalyticsUptimeClient from "@/components/analytics/views/AnalyticsUptimeClient";
import {
  type AnalyticsSearchParamsPromise,
  loadAnalyticsPageInitialState,
} from "@/lib/queries/analytics-page";

async function AnalyticsUptimeContent({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  const { filterKey, ...initialState } =
    await loadAnalyticsPageInitialState(searchParams);

  return <AnalyticsUptimeClient key={filterKey} {...initialState} />;
}

export default function UptimeReportsPage({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  return (
    <Suspense fallback={<AnalyticsPageSkeleton />}>
      <AnalyticsUptimeContent searchParams={searchParams} />
    </Suspense>
  );
}
