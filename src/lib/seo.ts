const DEFAULT_SITE_URL = "http://localhost:3000";

export function getSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // Ignore invalid build-time URL and fall back safely.
    }
  }
  return new URL(DEFAULT_SITE_URL);
}

export function getSiteOrigin(): string {
  return getSiteUrl().origin;
}
