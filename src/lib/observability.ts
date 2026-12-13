import { OBSERVABILITY_TIMEOUT_MS } from "@/lib/constants";

export interface ServerErrorTelemetryInput {
  digest?: string;
  message: string;
  path: string;
  method: string;
  routePath: string;
  routeType: string;
  renderSource?: string;
}

export interface WebVitalTelemetryInput {
  id: string;
  name: string;
  value: number;
  delta?: number;
  rating?: string;
  navigationType?: string;
  navigationURL?: string;
}

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const SECRET_PARAM_PATTERN =
  /(token|secret|password|authorization|cookie|key)=([^&\s]+)/gi;

export function scrubPii(input: string): string {
  return input
    .replace(EMAIL_PATTERN, "[REDACTED_EMAIL]")
    .replace(SECRET_PARAM_PATTERN, "$1=[REDACTED]")
    .slice(0, 500);
}

function parseSentryDsn(
  dsn: string,
): { envelopeUrl: string; publicKey: string } | null {
  try {
    const parsed = new URL(dsn);
    const projectId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    const publicKey = parsed.username;
    if (!projectId || !publicKey) return null;
    return {
      envelopeUrl: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`,
      publicKey,
    };
  } catch {
    return null;
  }
}

async function postTelemetryPayload(
  url: string,
  headers: Record<string, string>,
  body: string,
): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    OBSERVABILITY_TIMEOUT_MS,
  );
  try {
    await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: controller.signal,
    });
  } catch {
    // Never let observability transport failures crash request handling.
  } finally {
    clearTimeout(timeout);
  }
}

export async function reportServerError(
  input: ServerErrorTelemetryInput,
): Promise<void> {
  const sanitizedMessage = scrubPii(input.message);
  const sanitizedPath = scrubPii(input.path);

  const ingestUrl = process.env.OBSERVABILITY_INGEST_URL?.trim();
  if (ingestUrl) {
    await postTelemetryPayload(
      ingestUrl,
      { "Content-Type": "application/json" },
      JSON.stringify({
        kind: "server-error",
        timestamp: new Date().toISOString(),
        environment:
          process.env.APP_ENV || process.env.NODE_ENV || "production",
        digest: input.digest,
        message: sanitizedMessage,
        path: sanitizedPath,
        method: input.method,
        routePath: input.routePath,
        routeType: input.routeType,
        renderSource: input.renderSource,
      }),
    );
  }

  const sentryDsn = process.env.SENTRY_DSN?.trim();
  if (sentryDsn) {
    const parsed = parseSentryDsn(sentryDsn);
    if (parsed) {
      const eventId = crypto.randomUUID().replace(/-/g, "");
      const header = JSON.stringify({
        event_id: eventId,
        sent_at: new Date().toISOString(),
        dsn: sentryDsn,
      });
      const itemHeader = JSON.stringify({ type: "event" });
      const payload = JSON.stringify({
        event_id: eventId,
        level: "error",
        platform: "javascript",
        environment:
          process.env.APP_ENV || process.env.NODE_ENV || "production",
        message: sanitizedMessage,
        tags: {
          routePath: input.routePath,
          routeType: input.routeType,
          method: input.method,
          ...(input.digest ? { digest: input.digest } : {}),
        },
        extra: {
          path: sanitizedPath,
          renderSource: input.renderSource,
        },
      });
      await postTelemetryPayload(
        parsed.envelopeUrl,
        {
          "Content-Type": "application/x-sentry-envelope",
          "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}`,
        },
        `${header}\n${itemHeader}\n${payload}`,
      );
    }
  }
}

export async function reportWebVital(
  input: WebVitalTelemetryInput,
): Promise<void> {
  const ingestUrl = process.env.OBSERVABILITY_INGEST_URL?.trim();
  if (!ingestUrl) {
    return;
  }

  await postTelemetryPayload(
    ingestUrl,
    { "Content-Type": "application/json" },
    JSON.stringify({
      kind: "web-vital",
      timestamp: new Date().toISOString(),
      environment: process.env.APP_ENV || process.env.NODE_ENV || "production",
      name: input.name,
      value: Math.round(input.value * 1000) / 1000,
      delta:
        typeof input.delta === "number"
          ? Math.round(input.delta * 1000) / 1000
          : undefined,
      rating: input.rating,
      navigationType: input.navigationType,
      navigationURL: input.navigationURL
        ? scrubPii(input.navigationURL)
        : undefined,
    }),
  );
}
