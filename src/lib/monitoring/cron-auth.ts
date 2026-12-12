import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env";

function sha256Digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function safeCompareSecrets(
  candidate: string | null | undefined,
  expected: string | null | undefined,
): boolean {
  if (!candidate || !expected) {
    return false;
  }

  return timingSafeEqual(sha256Digest(candidate), sha256Digest(expected));
}

function extractBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.trim().match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function verifyCronHeaderSecret(request: Request): boolean {
  const cronSecret = getServerEnv().CRON_SECRET;

  const headerSecret = request.headers.get("x-cron-secret")?.trim();
  if (headerSecret && safeCompareSecrets(headerSecret, cronSecret)) {
    return true;
  }

  const bearerToken = extractBearerToken(request.headers.get("authorization"));
  if (bearerToken && safeCompareSecrets(bearerToken, cronSecret)) {
    return true;
  }

  return false;
}
