import type { FormatPreset, HourCycle, WeekStart } from '../config/types';
import { getFormatter } from './formatter-cache';
import { compilePattern, formatPattern, type CompiledPattern } from './pattern';
import { effectiveTimeZone, offsetAt, withZone, zonedParts } from './time-zone';

type FormatOptions = {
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

// Object.keys() returns string[]. The cast is safe, because PRESETS has exactly these keys.
export const FORMAT_PRESETS = Object.keys(PRESETS) as readonly FormatPreset[];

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

export type CompiledFormat =
  { kind: 'intl'; options: Intl.DateTimeFormatOptions; showsSeconds: boolean } | CompiledPattern;

/** Status bar clocks keep this result until their configuration changes. */
export function compileFormat(format: string): CompiledFormat {
  const preset = toPreset(format);
  if (preset.kind === 'intl') {
    return { ...preset, showsSeconds: preset.options.second !== undefined };
  }
  return compilePattern(preset.pattern);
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

/** Status bar helpers receive validated settings. An empty locale selects the Intl default. */
type ResolvedFormatOptions = { locale: string; timeZone: string; hourCycle?: HourCycle };

export function formatCompiled(
  date: Date,
  options: ResolvedFormatOptions,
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
export function formatZoneTime(date: Date, options: ResolvedFormatOptions): string {
  const intlOptions = withHourCycle(
    { weekday: 'short', hour: '2-digit', minute: '2-digit' },
    options.hourCycle,
  );
  return getFormatter(options.locale || undefined, withZone(intlOptions, options.timeZone)).format(
    date,
  );
}

/** Full date for the tooltip, for example "Saturday, December 12, 2026". */
export function formatLongDate(date: Date, locale: string, timeZone: string): string {
  return getFormatter(locale || undefined, withZone({ dateStyle: 'full' }, timeZone)).format(date);
}

/**
 * Date and time for screen readers, for example "Saturday, December 12, 2026 at 10:41 PM".
 * Intl builds a sentence of the locale, which reads better than a custom pattern like "[KW] W".
 */
export function formatAccessibleDateTime(date: Date, options: ResolvedFormatOptions): string {
  return getFormatter(
    options.locale || undefined,
    withZone(
      withHourCycle({ dateStyle: 'full', timeStyle: 'short' }, options.hourCycle),
      options.timeZone,
    ),
  ).format(date);
}

/** Difference of two offsets for the tooltip, for example "+8 h", "-5 h 30 min" or "±0 h". */
export function formatOffsetDifference(minutes: number): string {
  if (minutes === 0) {
    return '±0 h';
  }
  return (minutes > 0 ? '+' : '-') + formatDuration(Math.abs(minutes));
}

/** Positive number of minutes for the tooltip, for example "2 h", "1 h 30 min" or "45 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 ? `${hours} h` : '', rest > 0 ? `${rest} min` : ''].filter(Boolean).join(' ');
}

/**
 * Time range with its length for the tooltip, for example "15:00-17:00 (2 h)". The weekday shows
 * when the range starts on a later day in the time zone, for example "Wed 15:00-17:00 (2 h)".
 */
export function formatTimeRange(
  range: { start: number; end: number },
  now: Date,
  options: ResolvedFormatOptions,
): string {
  const start = new Date(range.start);
  const format = compileFormat('time');
  // At a rollback the excluded end belongs to the old clock for display, e.g. 01:30-02:00.
  const before = offsetAt(range.end - 1, options.timeZone);
  const end =
    before > offsetAt(range.end, options.timeZone)
      ? formatCompiled(
          new Date(range.end + before * 60_000),
          { ...options, timeZone: 'UTC' },
          format,
        )
      : formatCompiled(new Date(range.end), options, format);
  const from = zonedParts(start, options.timeZone);
  const today = zonedParts(now, options.timeZone);
  // Both dates are at most a few days apart, so the day of the month is enough.
  // A night shift that still runs can start yesterday. Its weekday would look like the next one.
  // Separate from the time, because some locales put the weekday after it, for example Japanese.
  const weekday =
    range.start <= now.getTime() || from.day === today.day
      ? ''
      : getFormatter(
          options.locale || undefined,
          withZone({ weekday: 'short' }, options.timeZone),
        ).format(start) + ' ';
  const length = formatDuration(Math.round((range.end - range.start) / 60_000));
  // First strong isolate: Arabic times keep their own direction inside the English line.
  return `\u2068${weekday}${formatCompiled(start, options, format)}-${end}\u2069 (${length})`;
}

/**
 * Short weekday names of the locale for one week, from `firstDay` on (ISO numbers: 1 is Monday,
 * 7 is Sunday). The default is Monday, the order of ISO 8601.
 */
export function weekdayNames(locale: string, firstDay = 1): string[] {
  const formatter = getFormatter(locale || undefined, { weekday: 'short', timeZone: 'UTC' });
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
  getWeekInfo?: () => { firstDay: number; weekend: number[] };
  weekInfo?: { firstDay: number; weekend: number[] };
};

export function resolveWeekend(territory: string | undefined): readonly number[] {
  if (!territory) return [6, 7];
  const info = new Intl.Locale('und-' + territory) as LocaleWithWeekInfo;
  return info.getWeekInfo?.().weekend ?? info.weekInfo?.weekend ?? [6, 7];
}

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
  return getFormatter(locale || undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** Offset from UTC for the tooltip, for example "UTC", "UTC+1" or "UTC-3:30". */
export function formatUtcOffset(minutes: number): string {
  if (minutes === 0) {
    return 'UTC';
  }
  const sign = minutes > 0 ? '+' : '-';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  return rest === 0 ? `UTC${sign}${hours}` : `UTC${sign}${hours}:${String(rest).padStart(2, '0')}`;
}

function withHourCycle(
  options: Intl.DateTimeFormatOptions,
  hourCycle: HourCycle | undefined,
): Intl.DateTimeFormatOptions {
  const value = HOUR_CYCLES[hourCycle ?? 'auto'];
  return value === undefined ? options : { ...options, hourCycle: value };
}

function toPreset(format: string): Preset {
  const trimmed = format.trim() || DEFAULT_FORMAT;
  return isPreset(trimmed) ? PRESETS[trimmed] : { kind: 'pattern', pattern: trimmed };
}
