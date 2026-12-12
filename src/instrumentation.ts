import type { Instrumentation } from "next";
import { reportServerError, scrubPii } from "@/lib/observability";

/**
 * Registers server-side startup validation and request error telemetry.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { validateServerEnv } = await import("@/lib/env");
    validateServerEnv();

    try {
      performance.mark("argus:server-register");
    } catch {
      // Ignore performance mark failures in restricted runtimes.
    }
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest?: unknown }).digest ?? "")
      : "";
  const rawMessage = error instanceof Error ? error.message : String(error);

  console.error("[argus:request-error]", {
    path: scrubPii(request.path),
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
    digest: digest || undefined,
    message: scrubPii(rawMessage),
  });

  await reportServerError({
    digest: digest || undefined,
    message: rawMessage,
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
  });
};
