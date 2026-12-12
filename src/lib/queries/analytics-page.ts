import "server-only";
import { redirect } from "next/navigation";
import type { AnalyticsInitialState } from "@/components/analytics/useAnalyticsData";
import { getCurrentUser } from "@/lib/auth/guards";
import {
  getAnalyticsData,
  parseAnalyticsSearchParams,
} from "@/lib/queries/analytics";

export type AnalyticsSearchParamsPromise = Promise<
  Record<string, string | string[] | undefined>
>;

/**
 * Loads authenticated, filter-scoped initial props for Server Component analytics pages.
 */
export async function loadAnalyticsPageInitialState(
  searchParamsPromise: AnalyticsSearchParamsPromise,
): Promise<AnalyticsInitialState & { filterKey: string }> {
  const [user, rawSearchParams] = await Promise.all([
    getCurrentUser(),
    searchParamsPromise,
  ]);

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  const parsed = parseAnalyticsSearchParams(rawSearchParams);
  const result = await getAnalyticsData(user, parsed);

  const filterKey = `${parsed.range}:${parsed.projectId}:${parsed.monitorId}`;

  if (!result.ok) {
    return {
      filterKey,
      initialData: null,
      initialRange: parsed.range,
      initialProjectId: parsed.projectId,
      initialMonitorId: parsed.monitorId,
      initialError: result.message,
    };
  }

  return {
    filterKey,
    initialData: result.data,
    initialRange: parsed.range,
    initialProjectId: parsed.projectId,
    initialMonitorId: parsed.monitorId,
    initialError: "",
  };
}
