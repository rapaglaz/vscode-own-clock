import { getFormatter, getSystemTimeZone } from './formatter-cache';
import { TIME_ZONE_TERRITORIES } from './time-zone-territories';

const zoneNames = new Map(
  Object.keys(TIME_ZONE_TERRITORIES).map(name => [name.toLowerCase(), name]),
);

/**
 * ICU keeps outdated names as canonical names, also for the time zone of the system, for example
 * "Europe/Kiev" for Europe/Kyiv. Generated from the links in the file `backward` of IANA tzdb
 * 2026f whose name Intl reports for the target, so that only the label changes.
 */
export const CURRENT_ZONE_NAMES: Readonly<Record<string, string | undefined>> = {
  'Africa/Asmera': 'Africa/Asmara',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Catamarca': 'America/Argentina/Catamarca',
  'America/Cordoba': 'America/Argentina/Cordoba',
  'America/Godthab': 'America/Nuuk',
  'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Jujuy': 'America/Argentina/Jujuy',
  'America/Louisville': 'America/Kentucky/Louisville',
  'America/Mendoza': 'America/Argentina/Mendoza',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Europe/Kiev': 'Europe/Kyiv',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Truk': 'Pacific/Chuuk',
};

/**
 * Preserve the name selected in Settings even when Intl resolves it to another city. Without a
 * known configured name, use the current IANA name of the zone.
 */
export function configuredZoneName(value: string, canonicalName: string): string {
  return (
    zoneNames.get(value.trim().toLowerCase()) ?? CURRENT_ZONE_NAMES[canonicalName] ?? canonicalName
  );
}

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

/** IANA name of the configured time zone, or of the system when the setting is empty or invalid. */
export function effectiveTimeZone(timeZone = ''): string {
  return resolveTimeZone(timeZone) ?? getSystemTimeZone();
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
export function offsetMinutesFromParts(date: Date, parts: ZonedParts): number {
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

export function offsetAt(time: number, timeZone: string): number {
  const date = new Date(time);
  return offsetMinutesFromParts(date, zonedParts(date, timeZone));
}

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** UTC periods with a constant offset. The search bounds are whole minutes. */
export function offsetPeriods(start: number, end: number, timeZone: string) {
  const periods: { start: number; end: number; offset: number }[] = [];
  let offset = offsetAt(start, timeZone);
  // Current zone rules have at most one transition per day. Only refine days with a change.
  for (let day = start; day < end; day += DAY_MS) {
    let high = Math.min(day + DAY_MS, end);
    const next = offsetAt(high, timeZone);
    if (next === offset) continue;
    let low = day;
    while (high - low > MINUTE_MS) {
      const mid = low + Math.floor((high - low) / (2 * MINUTE_MS)) * MINUTE_MS;
      if (offsetAt(mid, timeZone) === offset) low = mid;
      else high = mid;
    }
    periods.push({ start, end: high, offset });
    start = high;
    offset = next;
  }
  if (start < end) periods.push({ start, end, offset });
  return periods;
}

// A configured alias can belong to a different territory than the canonical name.
export function zoneTerritory(name: string, canonical: string) {
  return TIME_ZONE_TERRITORIES[name] ?? TIME_ZONE_TERRITORIES[canonical];
}

/**
 * Time zones for the tooltip: canonical names mapped to the first configured spelling, without the
 * time zone of the clock, because a second line with the same time gives no information.
 */
export function resolveComparisonZones(
  clockZone: string,
  zones: readonly string[],
): Map<string, string> {
  const result = new Map<string, string>();
  for (const zone of zones) {
    const resolved = resolveTimeZone(zone);
    if (resolved !== undefined && resolved !== clockZone && !result.has(resolved)) {
      result.set(resolved, configuredZoneName(zone, resolved));
    }
  }
  return result;
}

/**
 * Label of a time zone for the tooltip: the last part of the IANA name without underscores,
 * for example "America/Argentina/Buenos_Aires" gives "Buenos Aires".
 */
export function zoneLabel(timeZone: string): string {
  return (timeZone.split('/').at(-1) ?? timeZone).replaceAll('_', ' ');
}

// Intl captures the system zone at construction. Include it in the formatter cache key.
export function withZone(
  options: Intl.DateTimeFormatOptions,
  timeZone = effectiveTimeZone(),
): Intl.DateTimeFormatOptions {
  return { ...options, timeZone };
}
