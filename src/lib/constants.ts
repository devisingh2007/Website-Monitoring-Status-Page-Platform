export const MONITOR_ALLOWED_INTERVALS = [
  300, 600, 900, 1200, 1500, 1800,
] as const;

export const RETENTION_ALLOWED_DAYS = [7, 14, 30, 60, 90] as const;

export const SUPPORTED_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "Europe/London",
  "Asia/Singapore",
] as const;

export const DNS_LOOKUP_TIMEOUT_MS = 3_000;
export const OBSERVABILITY_TIMEOUT_MS = 3_000;
export const HEALTH_CACHE_TTL_MS = 5_000;

export const DEFAULT_MONITOR_TIMEOUT_MS = 10_000;
export const MIN_MONITOR_TIMEOUT_MS = 1_000;
export const MAX_MONITOR_TIMEOUT_MS = 30_000;

export const MAX_URL_LENGTH = 2048;
export const OBJECT_ID_HEX_REGEX = /^[a-f0-9]{24}$/i;

export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const API_MUTATION_WINDOW_MS = 60_000;

export const DEFAULT_LIST_PAGE_SIZE = 12;
export const MAX_LIST_PAGE_SIZE = 100;
