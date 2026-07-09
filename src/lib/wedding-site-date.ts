import type { WeddingDateFormat } from '@/types/wedding-site';
export type { WeddingDateFormat };

const FORMAT_OPTIONS: Record<WeddingDateFormat, Intl.DateTimeFormatOptions> = {
  default: { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' },
  short: { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' },
  numeric: { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' },
};

const formatters: Record<WeddingDateFormat, Intl.DateTimeFormat> = {
  default: new Intl.DateTimeFormat('nl-NL', FORMAT_OPTIONS.default),
  short: new Intl.DateTimeFormat('nl-NL', FORMAT_OPTIONS.short),
  numeric: new Intl.DateTimeFormat('nl-NL', FORMAT_OPTIONS.numeric),
};

const parseDate = (value: string): Date | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const isoMatch = /^\d{4}-\d{2}-\d{2}$/;
  const date = isoMatch.test(trimmed) ? new Date(`${trimmed}T00:00:00Z`) : new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
};

export const coerceWeddingDateFormat = (value: string | null | undefined): WeddingDateFormat => {
  if (value === 'short' || value === 'numeric' || value === 'default') {
    return value;
  }
  return 'default';
};

export const formatWeddingDate = (value: string, format: WeddingDateFormat): string => {
  const parsed = parseDate(value);
  if (!parsed) return value;
  return formatters[format].format(parsed);
};

export const formatWeddingDateRange = (
  startValue: string,
  endValue: string,
  format: WeddingDateFormat
): string => {
  const start = formatWeddingDate(startValue, format);
  const end = formatWeddingDate(endValue, format);
  if (!start) return end;
  if (!end) return start;
  return `${start} – ${end}`;
};
