export const DEFAULT_LOCALE = process.env.NEXT_PUBLIC_LOCALE || "en-IN";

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

export function formatDateTimeShort(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "dateTimeShort", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function formatMediumDateTime(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "mediumDateTime", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

export function formatShortDateHour(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "shortDateHour", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
  }).format(parsed);
}

export function formatShortDate(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(locale, "shortDate", {
    day: "2-digit",
    month: "short",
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

export function formatFullTime(
  input: string | number | Date,
  locale = DEFAULT_LOCALE,
  timeZone?: string,
): string {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return String(input);

  return getCachedDateTimeFormat(
    locale,
    timeZone ? `fullTime:${timeZone}` : "fullTime",
    {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      ...(timeZone ? { timeZone } : {}),
    },
  ).format(parsed);
}

export function formatNumber(value: number, locale = DEFAULT_LOCALE): string {
  return value.toLocaleString(locale);
}
