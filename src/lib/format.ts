export const DEFAULT_LOCALE = "en-IN";

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getCachedDateTimeFormat(
  locale: string,
  key: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const cacheKey = `${locale}:${key}`;
  const existing = dateFormatterCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const formatter = new Intl.DateTimeFormat(locale, options);
  dateFormatterCache.set(cacheKey, formatter);
  return formatter;
}

export function formatDate(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "date", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function formatDateTime(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "dateTime", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function formatDateTimeSeconds(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "dateTimeSec", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(parsed);
}

export function formatShortTime(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "shortTime", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function formatNumber(
  value: number,
  locale = DEFAULT_LOCALE,
): string {
  return value.toLocaleString(locale);
}
