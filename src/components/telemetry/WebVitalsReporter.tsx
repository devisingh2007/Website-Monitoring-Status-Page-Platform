"use client";

import { useReportWebVitals } from "next/web-vitals";

type WebVitalsMetric = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

function reportMetric(metric: WebVitalsMetric): void {
  const endpoint = process.env.NEXT_PUBLIC_WEB_VITALS_ENDPOINT || "/api/vitals";
  const body = JSON.stringify({
    id: metric.id,
    name: metric.name,
    value: metric.value,
    delta: metric.delta,
    rating: metric.rating,
    navigationType: metric.navigationType,
    navigationURL: metric.navigationURL,
  });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.sendBeacon === "function"
  ) {
    const blob = new Blob([body], { type: "application/json" });
    navigator.sendBeacon(endpoint, blob);
    return;
  }

  void fetch(endpoint, {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch(() => {
    // Ignore best-effort telemetry delivery failures.
  });
}

/**
 * Captures Core Web Vitals metrics and dispatches them via sendBeacon.
 */
export default function WebVitalsReporter() {
  useReportWebVitals(reportMetric);
  return null;
}
