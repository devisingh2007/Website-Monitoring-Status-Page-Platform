import type { RouterTransitionStartEvent, RouterTransitionType } from "next";

try {
  performance.mark("argus:client-init");
} catch {
  // Ignore Performance API errors in restricted environments.
}

/**
 * Observes App Router navigation transitions for client-side latency telemetry.
 */
export function onRouterTransitionStart(
  url: string,
  navigationType: RouterTransitionType,
  event?: RouterTransitionStartEvent,
): void {
  try {
    performance.mark("argus:route-transition-start", {
      detail: {
        url,
        navigationType,
        id: event?.id ?? null,
        prefetchIntent: event?.prefetchIntent ?? null,
      },
    });
  } catch {
    // Keep router transitions completely unaffected by telemetry failures.
  }
}
