"use client";

import { useEffect, useState } from "react";
import type {
  AnalyticsApiResponse,
  AnalyticsData,
  AnalyticsRange,
} from "@/types/analytics";

export function useAnalyticsData() {
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [projectId, setProjectId] = useState("all");
  const [monitorId, setMonitorId] = useState("all");
  const [refreshKey, setRefreshKey] = useState(0);

  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    const query = new URLSearchParams({ range });
    if (projectId !== "all") query.set("projectId", projectId);
    if (monitorId !== "all") query.set("monitorId", monitorId);

    fetch(`/api/analytics?${query.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const result = (await res.json()) as AnalyticsApiResponse;
        if (!res.ok || !result.success || !result.data) {
          throw new Error(result.message || "Failed to load analytics");
        }
        return result.data;
      })
      .then((payload) => {
        if (!isCurrent) return;
        setData(payload);
        setError("");
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load analytics");
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [range, projectId, monitorId, refreshKey]);

  const changeRange = (nextRange: AnalyticsRange) => {
    setLoading(true);
    setRange(nextRange);
  };

  const changeProject = (nextProjectId: string) => {
    setLoading(true);
    setProjectId(nextProjectId);
    setMonitorId("all");
  };

  const changeMonitor = (nextMonitorId: string) => {
    setLoading(true);
    setMonitorId(nextMonitorId);
  };

  const resetFilters = () => {
    setLoading(true);
    setRange("7d");
    setProjectId("all");
    setMonitorId("all");
  };

  const refresh = () => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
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
