"use client";

import { startTransition, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { buildAnalyticsHref } from "@/components/analytics/formatters";
import type {
  AnalyticsApiResponse,
  AnalyticsData,
  AnalyticsRange,
} from "@/types/analytics";

export interface AnalyticsInitialState {
  initialData?: AnalyticsData | null;
  initialRange?: AnalyticsRange;
  initialProjectId?: string;
  initialMonitorId?: string;
  initialError?: string;
}

export function useAnalyticsData({
  initialData = null,
  initialRange = "7d",
  initialProjectId = "all",
  initialMonitorId = "all",
  initialError = "",
}: AnalyticsInitialState = {}) {
  const pathname = usePathname();

  const [range, setRange] = useState<AnalyticsRange>(initialRange);
  const [projectId, setProjectId] = useState(initialProjectId);
  const [monitorId, setMonitorId] = useState(initialMonitorId);
  const [requestKey, setRequestKey] = useState(() =>
    initialData !== null || Boolean(initialError) ? 0 : 1,
  );

  const [data, setData] = useState<AnalyticsData | null>(initialData);
  const [loading, setLoading] = useState(
    () => initialData === null && !initialError,
  );
  const [error, setError] = useState(initialError);

  useEffect(() => {
    if (requestKey === 0) {
      return;
    }

    const controller = new AbortController();

    const query = new URLSearchParams({ range });
    if (projectId !== "all") query.set("projectId", projectId);
    if (monitorId !== "all") query.set("monitorId", monitorId);

    async function loadAnalytics() {
      try {
        const res = await fetch(`/api/analytics?${query.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        const result = (await res.json()) as AnalyticsApiResponse;
        if (!res.ok || !result.success || !result.data) {
          throw new Error(result.message || "Failed to load analytics");
        }

        startTransition(() => {
          setData(result.data ?? null);
          setError("");
          setLoading(false);
        });
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        startTransition(() => {
          setError(
            err instanceof Error ? err.message : "Failed to load analytics",
          );
          setLoading(false);
        });
      }
    }

    void loadAnalytics();

    return () => {
      controller.abort();
    };
  }, [monitorId, projectId, range, requestKey]);

  const syncUrlFilters = (
    nextRange: AnalyticsRange,
    nextProjectId: string,
    nextMonitorId: string,
  ) => {
    if (typeof window === "undefined") return;
    const nextHref = buildAnalyticsHref(pathname, {
      range: nextRange,
      projectId: nextProjectId,
      monitorId: nextMonitorId,
    });
    window.history.replaceState(null, "", nextHref);
  };

  const changeRange = (nextRange: AnalyticsRange) => {
    setLoading(true);
    setRange(nextRange);
    setRequestKey((k) => k + 1);
    syncUrlFilters(nextRange, projectId, monitorId);
  };

  const changeProject = (nextProjectId: string) => {
    setLoading(true);
    setProjectId(nextProjectId);
    setMonitorId("all");
    setRequestKey((k) => k + 1);
    syncUrlFilters(range, nextProjectId, "all");
  };

  const changeMonitor = (nextMonitorId: string) => {
    setLoading(true);
    setMonitorId(nextMonitorId);
    setRequestKey((k) => k + 1);
    syncUrlFilters(range, projectId, nextMonitorId);
  };

  const resetFilters = () => {
    setLoading(true);
    setRange("7d");
    setProjectId("all");
    setMonitorId("all");
    setRequestKey((k) => k + 1);
    syncUrlFilters("7d", "all", "all");
  };

  const refresh = () => {
    setLoading(true);
    setRequestKey((k) => k + 1);
  };

  return {
    data,
    loading,
    error,
    range,
    projectId,
    monitorId,
    changeRange,
    changeProject,
    changeMonitor,
    resetFilters,
    refresh,
  };
}
