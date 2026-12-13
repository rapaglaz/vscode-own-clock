import type { FormatPreset, HourCycle, WeekStart } from '../config/types';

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
  /** IANA time zone; empty, missing or invalid means the time zone of the system. */
  timeZone?: string;
};

/** Calendar date and wall clock time of an instant in one time zone. */
export type ZonedParts = {
  year: number;
  /** 1-12. */
  month: number;
  day: number;
  /** 0-23. */
  hour: number;
  minute: number;
  second: number;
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
  // RFC 3339 with the offset, so that a copied time is exact also outside of the time zone.
  rfc3339: { kind: 'pattern', pattern: 'YYYY-MM-DD[T]HH:mm:ssZ' },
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
  | 'W'
  | 'Z';

type Part = { kind: 'literal'; text: string } | { kind: 'token'; token: Token };

// Longer tokens come first, so that "MMMM" is not read as "MM" + "MM".
const TOKEN_PATTERN =
  /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|A|WW|W|Z/g;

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

/**
 * Returns the canonical IANA name, or undefined for an empty or invalid value.
 * Intl accepts any letter case, for example "europe/berlin" gives "Europe/Berlin".
 */
export function resolveTimeZone(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  try {
    return getFormatter('en-US', { timeZone: trimmed }).resolvedOptions().timeZone;
  } catch {
    // Intl throws a RangeError for an unknown time zone; the clock must still render.
    return undefined;
  }
}

type CompiledPattern = {
  kind: 'pattern';
  parts: readonly Part[];
  monthWithDay: boolean;
  showsSeconds: boolean;
};

export type CompiledFormat =
  { kind: 'intl'; options: Intl.DateTimeFormatOptions; showsSeconds: boolean } | CompiledPattern;

/** Status bar clocks keep this result until their configuration changes. */
export function compileFormat(format: string): CompiledFormat {
  const preset = toPreset(format);
  if (preset.kind === 'intl') {
    return { ...preset, showsSeconds: preset.options.second !== undefined };
  }
  const parts = tokenize(preset.pattern);
  return {
    kind: 'pattern',
    parts,
    // Polish uses different month forms in "12 grudnia" and "grudzień 2026".
    monthWithDay: parts.some(
      part => part.kind === 'token' && (part.token === 'D' || part.token === 'DD'),
    ),
    showsSeconds: parts.some(
      part => part.kind === 'token' && (part.token === 'ss' || part.token === 's'),
    ),
  };
}

export function formatDateTime(date: Date, options: FormatOptions): string {
  return formatCompiled(
    date,
    {
      locale: resolveLocale(options.locale) ?? '',
      timeZone: effectiveTimeZone(options.timeZone),
      hourCycle: options.hourCycle,
    },
    compileFormat(options.format),
  );
}

/** Clock settings are resolved once before rendering, outside the per-second path. */
export function formatCompiled(
  date: Date,
  options: { locale: string; timeZone: string; hourCycle?: HourCycle },
  format: CompiledFormat,
): string {
  const { timeZone, hourCycle } = options;
  const locale = options.locale || undefined;
  if (format.kind === 'pattern') {
    return formatPattern(date, format, locale, timeZone);
  }
  return getFormatter(locale, withZone(withHourCycle(format.options, hourCycle), timeZone)).format(
    date,
  );
}

/**
 * Short weekday and time for another time zone in the tooltip, for example "Sun 06:41".
 * The weekday shows when the other time zone is already on the next or previous day.
 */
export function formatZoneTime(date: Date, options: Omit<FormatOptions, 'format'>): string {
  const intlOptions = withHourCycle(
    { weekday: 'short', hour: '2-digit', minute: '2-digit' },
    options.hourCycle,
  );
  return getFormatter(
    resolveLocale(options.locale),
    withZone(intlOptions, resolveTimeZone(options.timeZone ?? '')),
  ).format(date);
}

/** Full date for the tooltip, for example "Saturday, December 12, 2026". */
export function formatLongDate(date: Date, locale: string, timeZone = ''): string {
  return getFormatter(
    resolveLocale(locale),
    withZone({ dateStyle: 'full' }, resolveTimeZone(timeZone)),
  ).format(date);
}

/**
 * Date and time for screen readers, for example "Saturday, December 12, 2026 at 10:41 PM".
 * Intl builds a sentence of the locale, which reads better than a custom pattern like "[KW] W".
 */
export function formatAccessibleDateTime(
  date: Date,
  options: Omit<FormatOptions, 'format'>,
): string {
  return getFormatter(
    resolveLocale(options.locale),
    withZone(
      withHourCycle({ dateStyle: 'full', timeStyle: 'short' }, options.hourCycle),
      resolveTimeZone(options.timeZone ?? ''),
    ),
  ).format(date);
}

/** IANA name of the configured time zone, or of the system when the setting is empty or invalid. */
export function effectiveTimeZone(timeZone = ''): string {
  const configured = resolveTimeZone(timeZone);
  if (configured !== undefined) {
    return configured;
  }
  const systemZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (lastSystemZone !== undefined && lastSystemZone !== systemZone) {
    clearFormatterCache();
  }
  lastSystemZone = systemZone;
  return systemZone;
}

/**
 * Date and time of an instant in a time zone. The Date getters know only the time zone of the
 * system, so the numbers come from Intl. The locale en-US with h23 gives ASCII digits and 0-23.
 */
export function zonedParts(date: Date, timeZone: string | undefined): ZonedParts {
  const parts = getFormatter(
    'en-US',
    withZone(
      {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        hourCycle: 'h23',
      },
      timeZone,
    ),
  ).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find(part => part.type === type)?.value ?? 0);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

/** Offset of a time zone from UTC in minutes at an instant, for example 60 for Berlin in winter. */
export function zoneOffsetMinutes(date: Date, timeZone: string | undefined): number {
  return offsetMinutesFromParts(date, zonedParts(date, timeZone));
}

function offsetMinutesFromParts(date: Date, parts: ZonedParts): number {
  const wallClock = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  // The parts have no milliseconds, so the instant is cut to full seconds as well.
  const instant = Math.floor(date.getTime() / 1_000) * 1_000;
  return Math.round((wallClock - instant) / 60_000);
}

/** Difference of two offsets for the tooltip, for example "+8 h", "-5 h 30 min" or "±0 h". */
export function formatOffsetDifference(minutes: number): string {
  if (minutes === 0) {
    return '±0 h';
  }
  const sign = minutes > 0 ? '+' : '-';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  return rest === 0 ? `${sign}${hours} h` : `${sign}${hours} h ${rest} min`;
}

/**
 * Time zones for the tooltip: canonical names, without invalid entries, duplicates and the
 * time zone of the clock, because a second line with the same time gives no information.
 */
export function resolveExtraZones(clockZone: string, zones: readonly string[]): string[] {
  const result = new Set<string>();
  for (const zone of zones) {
    const resolved = resolveTimeZone(zone);
    if (resolved !== undefined && resolved !== clockZone) {
      result.add(resolved);
    }
  }
  return [...result];
}

/**
 * Label of a time zone for the tooltip: the last part of the IANA name without underscores,
 * for example "America/Argentina/Buenos_Aires" gives "Buenos Aires".
 */
export function zoneLabel(timeZone: string): string {
  return (timeZone.split('/').at(-1) ?? timeZone).replaceAll('_', ' ');
}

/**
 * ISO 8601 week number of the date in the time zone (default: the system): weeks start on
 * Monday, and week 1 is the week with the first Thursday of the year.
 */
export function isoWeek(date: Date, timeZone?: string): number {
  return isoWeekOf(zonedParts(date, timeZone));
}

/**
 * Short weekday names of the locale for one week, from `firstDay` on (ISO numbers: 1 is Monday,
 * 7 is Sunday). The default is Monday, the order of ISO 8601.
 */
export function weekdayNames(locale: string, firstDay = 1): string[] {
  const formatter = getFormatter(resolveLocale(locale), { weekday: 'short', timeZone: 'UTC' });
  // 5 January 2026 is a Monday; UTC dates and a UTC formatter never shift the day.
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(Date.UTC(2026, 0, 4 + firstDay + index))),
  );
}

export function isWeekStart(value: unknown): value is WeekStart {
  return value === 'default' || value === 'monday';
}

// Older V8 versions have the getter `weekInfo` instead of the method; lib es2024 has neither.
type LocaleWithWeekInfo = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
};

/**
 * First day of the calendar week as an ISO number (1 is Monday, 7 is Sunday). `default` takes the
 * day from the locale, for example Sunday for en-US, and Monday when Intl has no week data.
 */
export function resolveWeekStart(weekStart: WeekStart, locale: string): number {
  if (weekStart === 'monday') {
    return 1;
  }
  const tag = resolveLocale(locale) ?? new Intl.DateTimeFormat().resolvedOptions().locale;
  const info = new Intl.Locale(tag) as LocaleWithWeekInfo;
  const firstDay = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
  return typeof firstDay === 'number' && firstDay >= 1 && firstDay <= 7 ? firstDay : 1;
}

/** Month and year as a title, for example "December 2026" or "grudzień 2026"; month is 1-12. */
export function formatMonthYear(year: number, month: number, locale: string): string {
  // Without a day Intl uses the standalone form of the month, which is correct for a title.
  return getFormatter(resolveLocale(locale), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** Offset from UTC as in ISO 8601 and RFC 3339, for example "+01:00", "-03:30" or "+00:00". */
export function formatIsoOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const hours = Math.floor(Math.abs(minutes) / 60);
  return `${sign}${pad(hours)}:${pad(Math.abs(minutes) % 60)}`;
}

/** Offset from UTC for the tooltip, for example "UTC", "UTC+1" or "UTC-3:30". */
export function formatUtcOffset(minutes: number): string {
  if (minutes === 0) {
    return 'UTC';
  }
  const sign = minutes > 0 ? '+' : '-';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  return rest === 0 ? `UTC${sign}${hours}` : `UTC${sign}${hours}:${pad(rest)}`;
}

function isoWeekOf(parts: Pick<ZonedParts, 'year' | 'month' | 'day'>): number {
  // UTC arithmetic on the calendar date avoids errors from daylight saving time.
  const day = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const weekday = day.getUTCDay() || 7;
  // The Thursday of the same week decides the year that the week belongs to.
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  return Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

function withHourCycle(
  options: Intl.DateTimeFormatOptions,
  hourCycle: HourCycle | undefined,
): Intl.DateTimeFormatOptions {
  const value = HOUR_CYCLES[hourCycle ?? 'auto'];
  return value === undefined ? options : { ...options, hourCycle: value };
}

// Intl captures the system zone at construction. Include it in the formatter cache key.
function withZone(
  options: Intl.DateTimeFormatOptions,
  timeZone = effectiveTimeZone(),
): Intl.DateTimeFormatOptions {
  return { ...options, timeZone };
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

function formatPattern(
  date: Date,
  { parts, monthWithDay }: CompiledPattern,
  locale: string | undefined,
  timeZone: string,
): string {
  const zoned = zonedParts(date, timeZone);
  const names: NameContext = { date, locale, timeZone };
  return parts
    .map(part =>
      part.kind === 'literal' ? part.text : tokenValue(part.token, zoned, names, monthWithDay),
    )
    .join('');
}

/** What a name token needs: the instant, the locale for the language and the time zone. */
type NameContext = { date: Date; locale: string | undefined; timeZone: string | undefined };

// Numbers come from the zoned parts, so that they are always ASCII digits with a fixed padding.
// Intl formats names with the same time zone, so that a name and a number never disagree.
function tokenValue(
  token: Token,
  zoned: ZonedParts,
  names: NameContext,
  monthWithDay: boolean,
): string {
  const hours = zoned.hour;
  switch (token) {
    case 'YYYY':
      return String(zoned.year).padStart(4, '0');
    case 'YY':
      return pad(zoned.year % 100);
    case 'MMMM':
      return monthName(names, 'long', monthWithDay);
    case 'MMM':
      return monthName(names, 'short', monthWithDay);
    case 'MM':
      return pad(zoned.month);
    case 'M':
      return String(zoned.month);
    case 'DD':
      return pad(zoned.day);
    case 'D':
      return String(zoned.day);
    case 'dddd':
      return namePart(names, { weekday: 'long' }, 'weekday');
    case 'ddd':
      return namePart(names, { weekday: 'short' }, 'weekday');
    case 'HH':
      return pad(hours);
    case 'H':
      return String(hours);
    case 'hh':
      return pad(hours % 12 || 12);
    case 'h':
      return String(hours % 12 || 12);
    case 'mm':
      return pad(zoned.minute);
    case 'm':
      return String(zoned.minute);
    case 'ss':
      return pad(zoned.second);
    case 's':
      return String(zoned.second);
    case 'A':
      return namePart(names, { hour: 'numeric', hourCycle: 'h12' }, 'dayPeriod');
    case 'WW':
      return pad(isoWeekOf(zoned));
    case 'W':
      return String(isoWeekOf(zoned));
    case 'Z':
      return formatIsoOffset(offsetMinutesFromParts(names.date, zoned));
  }
}

function monthName(names: NameContext, width: 'long' | 'short', withDay: boolean): string {
  const options: Intl.DateTimeFormatOptions = withDay
    ? { day: 'numeric', month: width }
    : { month: width };
  return namePart(names, options, 'month');
}

function namePart(
  names: NameContext,
  options: Intl.DateTimeFormatOptions,
  type: Intl.DateTimeFormatPartTypes,
): string {
  const part = getFormatter(names.locale, withZone(options, names.timeZone))
    .formatToParts(names.date)
    .find(item => item.type === type);
  return part?.value ?? '';
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

// The clock renders up to every second; a new Intl.DateTimeFormat for every render is expensive.
const formatters = new Map<string, Intl.DateTimeFormat>();
let lastSystemZone: string | undefined;

export function clearFormatterCache(): void {
  formatters.clear();
  lastSystemZone = undefined;
}

function getFormatter(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    // Localized names must match the Gregorian numeric tokens, ISO weeks and calendar grid.
    formatter = new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory' });
    formatters.set(key, formatter);
  }
  return formatter;
}
