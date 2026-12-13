import { z } from "zod";
import {
  MAX_MONITOR_TIMEOUT_MS,
  MAX_URL_LENGTH,
  MIN_MONITOR_TIMEOUT_MS,
  MONITOR_ALLOWED_INTERVALS,
  OBJECT_ID_HEX_REGEX,
} from "@/lib/constants";

export function parseHttpUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password
  ) {
    return null;
  }

  return parsed;
}

export const monitorUrlSchema = z
  .string()
  .trim()
  .min(1, "URL is required.")
  .max(MAX_URL_LENGTH, `URL cannot exceed ${MAX_URL_LENGTH} characters.`)
  .refine(
    (value) => parseHttpUrl(value) !== null,
    "Only valid HTTP and HTTPS URLs are supported.",
  );

export const monitorIntervalSchema = z
  .number()
  .int("Monitor interval must be an integer.")
  .refine(
    (value) => (MONITOR_ALLOWED_INTERVALS as readonly number[]).includes(value),
    "Invalid interval. Choose between 5 and 30 minutes.",
  );

export const monitorTimeoutSchema = z
  .number()
  .int("Timeout must be an integer.")
  .min(
    MIN_MONITOR_TIMEOUT_MS,
    `Timeout must be between ${MIN_MONITOR_TIMEOUT_MS} and ${MAX_MONITOR_TIMEOUT_MS} milliseconds.`,
  )
  .max(
    MAX_MONITOR_TIMEOUT_MS,
    `Timeout must be between ${MIN_MONITOR_TIMEOUT_MS} and ${MAX_MONITOR_TIMEOUT_MS} milliseconds.`,
  );

export const monitorExpectedStatusCodesSchema = z
  .array(
    z
      .number()
      .int("Expected status codes must be integers between 200 and 599.")
      .min(200, "Expected status codes must be integers between 200 and 599.")
      .max(599, "Expected status codes must be integers between 200 and 599."),
  )
  .min(1, "Provide at least one expected HTTP status code.")
  .max(20, "Maximum 20 expected status codes allowed.")
  .refine(
    (codes) => new Set(codes).size === codes.length,
    "Duplicate status codes are not allowed.",
  );

export const createMonitorSchema = z.object({
  projectId: z.string().regex(OBJECT_ID_HEX_REGEX, "Invalid project ID."),
  name: z
    .string()
    .trim()
    .min(2, "Monitor name must be between 2 and 100 characters.")
    .max(100, "Monitor name must be between 2 and 100 characters."),
  url: monitorUrlSchema,
  type: z.enum(["website", "api"], {
    error: "Monitor type must be website or api.",
  }),
  interval: monitorIntervalSchema.default(300),
  timeout: monitorTimeoutSchema.default(10000),
  expectedStatusCodes: monitorExpectedStatusCodesSchema.default([200]),
});

export const updateMonitorSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Monitor name must be between 2 and 100 characters.")
      .max(100, "Monitor name must be between 2 and 100 characters.")
      .optional(),
    url: monitorUrlSchema.optional(),
    type: z
      .enum(["website", "api"], {
        error: "Monitor type must be website or api.",
      })
      .optional(),
    interval: monitorIntervalSchema.optional(),
    timeout: monitorTimeoutSchema.optional(),
    expectedStatusCodes: monitorExpectedStatusCodesSchema.optional(),
    enabled: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "No valid editable fields provided.",
  });

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;
