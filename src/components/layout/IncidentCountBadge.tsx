"use client";

import { useCallback, useEffect, useState } from "react";

interface IncidentCountBadgeProps {
  initialCount: number;
}

/**
 * Displays the open-incident badge and refreshes only when incident mutations dispatch an update event.
 */
export default function IncidentCountBadge({
  initialCount,
}: IncidentCountBadgeProps) {
  const [openIncidentCount, setOpenIncidentCount] = useState(initialCount);

  const refreshOpenIncidentCount = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(
        "/api/incidents?status=open&countOnly=true",
        {
          cache: "no-store",
          signal,
        },
      );
      const result = await response.json();
      if (response.ok && result.success) {
        setOpenIncidentCount(result.pagination?.total ?? 0);
      }
    } catch {
      // Keep the previous badge count if the request aborts or fails.
    }
  }, []);

  useEffect(() => {
    let controller: AbortController | null = null;

    function handleIncidentsChanged() {
      controller?.abort();
      controller = new AbortController();
      void refreshOpenIncidentCount(controller.signal);
    }

    window.addEventListener("argus:incidents-changed", handleIncidentsChanged);
    return () => {
      controller?.abort();
      window.removeEventListener(
        "argus:incidents-changed",
        handleIncidentsChanged,
      );
    };
  }, [refreshOpenIncidentCount]);

  if (openIncidentCount <= 0) {
    return null;
  }

  return (
    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-600">
      {openIncidentCount > 99 ? "99+" : openIncidentCount}
    </span>
  );
}
