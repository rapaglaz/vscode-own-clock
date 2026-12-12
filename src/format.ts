import type { FormatPreset, HourCycle } from './types';

export type FormatOptions = {
  /** A preset or a custom pattern; empty means the `time` preset. */
  format: string;
  /** BCP 47 locale tag; empty or invalid means the default locale of Intl. */
  locale: string;
  /**
   * Forces 12 or 24 hours in the presets `time` and `datetime`; default `auto`.
   * Patterns ignore it, because `HH` and `hh` choose the hours explicitly.
   */
  hourCycle?: HourCycle;
};

const HOUR_CYCLES: Record<HourCycle, Intl.DateTimeFormatOptions['hourCycle']> = {
  auto: undefined,
  '12h': 'h12',
  // h23 (0-23), not h24 (1-24), so that midnight is 00:05 and not 24:05.
  '24h': 'h23',
};

export function isHourCycle(value: unknown): value is HourCycle {
  return typeof value === 'string' && Object.hasOwn(HOUR_CYCLES, value);
}

type Preset =
  { kind: 'intl'; options: Intl.DateTimeFormatOptions } | { kind: 'pattern'; pattern: string };

const PRESETS: Record<FormatPreset, Preset> = {
  time: { kind: 'intl', options: { hour: '2-digit', minute: '2-digit' } },
  datetime: {
    kind: 'intl',
    options: {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    },
  },
  iso: { kind: 'pattern', pattern: 'YYYY-MM-DD HH:mm' },
};

type Token =
  | 'YYYY'
  | 'YY'
  | 'MMMM'
  | 'MMM'
  | 'MM'
  | 'M'
  | 'DD'
  | 'D'
  | 'dddd'
  | 'ddd'
  | 'HH'
  | 'H'
  | 'hh'
  | 'h'
  | 'mm'
  | 'm'
  | 'ss'
  | 's'
  | 'A'
  | 'WW'
  | 'W';

type Part = { kind: 'literal'; text: string } | { kind: 'token'; token: Token };

// Longer tokens come first, so that "MMMM" is not read as "MM" + "MM".
const TOKEN_PATTERN =
  /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|A|WW|W/g;

export const DEFAULT_FORMAT: FormatPreset = 'time';

export function isPreset(value: string): value is FormatPreset {
  return Object.hasOwn(PRESETS, value);
}

/** Returns the canonical locale tag, or undefined for an empty or invalid value. */
export function resolveLocale(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  try {
    return Intl.getCanonicalLocales(trimmed)[0];
  } catch {
    // Intl throws a RangeError for tags like "de_DE"; the clock must still render.
    return undefined;
  }
}

export function formatDateTime(date: Date, options: FormatOptions): string {
  const locale = resolveLocale(options.locale);
  const preset = toPreset(options.format);
  if (preset.kind === 'pattern') {
    return formatPattern(date, preset.pattern, locale);
  }
  const hourCycle = HOUR_CYCLES[options.hourCycle ?? 'auto'];
  const intlOptions = hourCycle === undefined ? preset.options : { ...preset.options, hourCycle };
  return getFormatter(locale, intlOptions).format(date);
}

/** True when the format renders seconds, so that the timer must tick every second. */
export function showsSeconds(format: string): boolean {
  const preset = toPreset(format);
  if (preset.kind === 'intl') {
    return preset.options.second !== undefined;
  }
  return tokenize(preset.pattern).some(
    part => part.kind === 'token' && (part.token === 'ss' || part.token === 's'),
  );
}

/** Full date for the tooltip, for example "Saturday, December 12, 2026". */
export function formatLongDate(date: Date, locale: string): string {
  return getFormatter(resolveLocale(locale), { dateStyle: 'full' }).format(date);
}

/** IANA name of the time zone that Intl uses, for example "Europe/Berlin". */
export function currentTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * ISO 8601 week number of the local date: weeks start on Monday, and week 1 is the week
 * with the first Thursday of the year.
 */
export function isoWeek(date: Date): number {
  // UTC arithmetic on the local calendar date avoids errors from daylight saving time.
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = day.getUTCDay() || 7;
  // The Thursday of the same week decides the year that the week belongs to.
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  return Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

function toPreset(format: string): Preset {
  const trimmed = format.trim() || DEFAULT_FORMAT;
  return isPreset(trimmed) ? PRESETS[trimmed] : { kind: 'pattern', pattern: trimmed };
}

function tokenize(pattern: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const match of pattern.matchAll(TOKEN_PATTERN)) {
    if (match.index > last) {
      parts.push({ kind: 'literal', text: pattern.slice(last, match.index) });
    }
    const escaped = match[1];
    parts.push(
      escaped !== undefined
        ? { kind: 'literal', text: escaped }
        : { kind: 'token', token: match[0] as Token },
    );
    last = match.index + match[0].length;
  }
  if (last < pattern.length) {
    parts.push({ kind: 'literal', text: pattern.slice(last) });
  }
  return parts;
}

function formatPattern(date: Date, pattern: string, locale: string | undefined): string {
  const parts = tokenize(pattern);
  // Languages like Polish use another month form next to a day ("12 grudnia", "grudzień 2026").
  const monthWithDay = parts.some(
    part => part.kind === 'token' && (part.token === 'D' || part.token === 'DD'),
  );
  return parts
    .map(part =>
      part.kind === 'literal' ? part.text : tokenValue(part.token, date, locale, monthWithDay),
    )
    .join('');
}

// Numbers come from the Date getters, so that they are always ASCII digits with a fixed padding.
// Intl is used only for names, which depend on the locale.
function tokenValue(
  token: Token,
  date: Date,
  locale: string | undefined,
  monthWithDay: boolean,
): string {
  const hours = date.getHours();
  switch (token) {
    case 'YYYY':
      return String(date.getFullYear()).padStart(4, '0');
    case 'YY':
      return pad(date.getFullYear() % 100);
    case 'MMMM':
      return monthName(date, locale, 'long', monthWithDay);
    case 'MMM':
      return monthName(date, locale, 'short', monthWithDay);
    case 'MM':
      return pad(date.getMonth() + 1);
    case 'M':
      return String(date.getMonth() + 1);
    case 'DD':
      return pad(date.getDate());
    case 'D':
      return String(date.getDate());
    case 'dddd':
      return namePart(date, locale, { weekday: 'long' }, 'weekday');
    case 'ddd':
      return namePart(date, locale, { weekday: 'short' }, 'weekday');
    case 'HH':
      return pad(hours);
    case 'H':
      return String(hours);
    case 'hh':
      return pad(hours % 12 || 12);
    case 'h':
      return String(hours % 12 || 12);
    case 'mm':
      return pad(date.getMinutes());
    case 'm':
      return String(date.getMinutes());
    case 'ss':
      return pad(date.getSeconds());
    case 's':
      return String(date.getSeconds());
    case 'A':
      return namePart(date, locale, { hour: 'numeric', hourCycle: 'h12' }, 'dayPeriod');
    case 'WW':
      return pad(isoWeek(date));
    case 'W':
      return String(isoWeek(date));
  }
}

function monthName(
  date: Date,
  locale: string | undefined,
  width: 'long' | 'short',
  withDay: boolean,
): string {
  const options: Intl.DateTimeFormatOptions = withDay
    ? { day: 'numeric', month: width }
    : { month: width };
  return namePart(date, locale, options, 'month');
}

function namePart(
  date: Date,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
  type: Intl.DateTimeFormatPartTypes,
): string {
  const part = getFormatter(locale, options)
    .formatToParts(date)
    .find(item => item.type === type);
  return part?.value ?? '';
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

// The clock renders up to every second; a new Intl.DateTimeFormat for every render is expensive.
const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter;
}
