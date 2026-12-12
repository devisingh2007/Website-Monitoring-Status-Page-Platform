import type { Metadata } from "next";
import { Suspense } from "react";
import AnalyticsPageSkeleton from "@/components/analytics/AnalyticsPageSkeleton";
import AnalyticsAvailabilityClient from "@/components/analytics/views/AnalyticsAvailabilityClient";

export const metadata: Metadata = {
  title: "Availability Analytics",
  description: "Detailed availability metrics across monitored endpoints.",
};
import {
  type AnalyticsSearchParamsPromise,
  loadAnalyticsPageInitialState,
} from "@/lib/queries/analytics-page";

async function AnalyticsAvailabilityContent({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  const { filterKey, ...initialState } =
    await loadAnalyticsPageInitialState(searchParams);

  return <AnalyticsAvailabilityClient key={filterKey} {...initialState} />;
}

export default function AvailabilityHistoryPage({
  searchParams,
}: {
  searchParams: AnalyticsSearchParamsPromise;
}) {
  return (
    <Suspense fallback={<AnalyticsPageSkeleton />}>
      <AnalyticsAvailabilityContent searchParams={searchParams} />
    </Suspense>
  );
}
