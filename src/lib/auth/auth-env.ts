import { z } from "zod";

export const AUTH_SECRET_MIN_LENGTH = 32;

const authSecretSchema = z
  .string({ error: "AUTH_SECRET environment variable is required" })
  .trim()
  .min(
    AUTH_SECRET_MIN_LENGTH,
    `AUTH_SECRET must be at least ${AUTH_SECRET_MIN_LENGTH} characters long`,
  );

/**
 * Edge/Proxy-safe accessor for AUTH_SECRET so src/proxy.ts and session helpers
 * never import Node-only modules or expose secret values in error messages.
 */
export function getAuthSecret(): string {
  const parsed = authSecretSchema.safeParse(process.env.AUTH_SECRET);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ||
        "Invalid AUTH_SECRET environment variable",
    );
  }
  return parsed.data;
}
