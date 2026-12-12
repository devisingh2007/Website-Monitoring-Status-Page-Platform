import type { Instrumentation } from "next";

/**
 * Registers minimal server-side startup hooks and request error telemetry.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      performance.mark("argus:server-register");
    } catch {
      // Ignore performance mark failures in restricted runtimes.
    }
  }
}

export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context,
) => {
  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest?: unknown }).digest ?? "")
      : "";

  console.error("[argus:request-error]", {
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
    digest: digest || undefined,
    message: error instanceof Error ? error.message : String(error),
  });
};
