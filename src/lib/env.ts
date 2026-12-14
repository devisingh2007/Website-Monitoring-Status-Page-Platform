import "server-only";
import { z } from "zod";
import { AUTH_SECRET_MIN_LENGTH } from "@/lib/auth/auth-env";

const optionalTrimmedString = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().trim().optional(),
);

const optionalUrlSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().trim().url("Must be a valid URL").optional(),
);

const trustedProxyHopsSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.coerce
    .number()
    .int("TRUSTED_PROXY_HOPS must be an integer")
    .min(0, "TRUSTED_PROXY_HOPS cannot be negative")
    .max(10, "TRUSTED_PROXY_HOPS cannot exceed 10")
    .optional(),
);

export const serverEnvSchema = z.object({
  MONGODB_URI: z
    .string({ error: "MONGODB_URI environment variable is required" })
    .trim()
    .min(1, "MONGODB_URI environment variable cannot be empty"),
  AUTH_SECRET: z
    .string({ error: "AUTH_SECRET environment variable is required" })
    .trim()
    .min(
      AUTH_SECRET_MIN_LENGTH,
      `AUTH_SECRET must be at least ${AUTH_SECRET_MIN_LENGTH} characters long`,
    ),
  CRON_SECRET: z
    .string({ error: "CRON_SECRET environment variable is required" })
    .trim()
    .min(1, "CRON_SECRET environment variable cannot be empty"),
  NEXT_PUBLIC_APP_URL: z
    .string({ error: "NEXT_PUBLIC_APP_URL environment variable is required" })
    .trim()
    .url("NEXT_PUBLIC_APP_URL must be a valid URL"),
  ADMIN_SETUP_SECRET: optionalTrimmedString,
  NEXT_PUBLIC_WEB_VITALS_ENDPOINT: optionalTrimmedString,
  TRUSTED_PROXY_HOPS: trustedProxyHopsSchema,
  SENTRY_DSN: optionalUrlSchema,
  OBSERVABILITY_INGEST_URL: optionalUrlSchema,
  RESEND_API_KEY: optionalTrimmedString,
  EMAIL_FROM: optionalTrimmedString,
  APP_ENV: optionalTrimmedString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

/**
 * Validates server environment variables once per process without ever logging
 * or interpolating secret values into error output.
 */
export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) {
    return cachedServerEnv;
  }

  const resolvedAppUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

  const parsed = serverEnvSchema.safeParse({
    MONGODB_URI: process.env.MONGODB_URI,
    AUTH_SECRET: process.env.AUTH_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
    NEXT_PUBLIC_APP_URL: resolvedAppUrl,
    ADMIN_SETUP_SECRET: process.env.ADMIN_SETUP_SECRET,
    NEXT_PUBLIC_WEB_VITALS_ENDPOINT:
      process.env.NEXT_PUBLIC_WEB_VITALS_ENDPOINT,
    TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS,
    SENTRY_DSN: process.env.SENTRY_DSN,
    OBSERVABILITY_INGEST_URL: process.env.OBSERVABILITY_INGEST_URL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    APP_ENV: process.env.APP_ENV,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment configuration: ${details}`);
  }

  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

export function validateServerEnv(): void {
  getServerEnv();
}
