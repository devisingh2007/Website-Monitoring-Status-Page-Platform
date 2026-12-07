import { createHash, timingSafeEqual } from "node:crypto";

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

export function verifyBearerCronAuth(authorizationHeader: string | null): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || !authorizationHeader) {
    return false;
  }

  return safeCompareSecrets(authorizationHeader, `Bearer ${cronSecret}`);
}

export function verifyCronHeaderSecret(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return false;
  }

  const headerSecret = request.headers.get("x-cron-secret");
  if (headerSecret && safeCompareSecrets(headerSecret, cronSecret)) {
    return true;
  }

  const authorization = request.headers.get("authorization");
  if (authorization && safeCompareSecrets(authorization, `Bearer ${cronSecret}`)) {
    return true;
  }

  return false;
}
