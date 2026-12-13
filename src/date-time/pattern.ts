import { isoWeekOf } from './calendar';
import { getFormatter } from './formatter-cache';
import { offsetMinutesFromParts, withZone, zonedParts, type ZonedParts } from './time-zone';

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
  | 'Z'
  | 'X'
  | 'x';

type Part = { kind: 'literal'; text: string } | { kind: 'token'; token: Token };

// Longer tokens come first, so that "MMMM" is not read as "MM" + "MM".
const TOKEN_PATTERN =
  /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|A|WW|W|Z|X|x/g;

export type CompiledPattern = {
  kind: 'pattern';
  parts: readonly Part[];
  monthWithDay: boolean;
  showsSeconds: boolean;
};

export function compilePattern(pattern: string): CompiledPattern {
  const parts = tokenize(pattern);
  return {
    kind: 'pattern',
    parts,
    // Polish uses different month forms in "12 grudnia" and "grudzień 2026".
    monthWithDay: parts.some(
      part => part.kind === 'token' && (part.token === 'D' || part.token === 'DD'),
    ),
    showsSeconds: parts.some(
      part =>
        part.kind === 'token' &&
        (part.token === 'ss' || part.token === 's' || part.token === 'X' || part.token === 'x'),
    ),
  };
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

export function formatPattern(
  date: Date,
  { parts, monthWithDay }: CompiledPattern,
  locale: string | undefined,
  timeZone: string,
): string {
  const zoned = zonedParts(date, timeZone);
  const names: NameContext = { date, locale, timeZone };
  return parts
    .map((part, index) =>
      part.kind === 'literal'
        ? part.text
        : tokenValue(part.token, zoned, names, monthWithDay, parts[index + 1]),
    )
    .join('');
}

/** What a name token needs: the instant, the locale for the language and the time zone. */
type NameContext = { date: Date; locale: string | undefined; timeZone: string };

// Use zoned parts for calendar and clock numbers to keep ASCII digits and fixed padding.
// Intl formats names with the same time zone, so that a name and a number never disagree.
function tokenValue(
  token: Token,
  zoned: ZonedParts,
  names: NameContext,
  monthWithDay: boolean,
  next: Part | undefined,
): string {
  const hours = zoned.hour;
  switch (token) {
    case 'YYYY':
      return String(zoned.year).padStart(4, '0');
    case 'YY':
      return pad(zoned.year % 100);
    case 'MMMM':
      return monthName(names, 'long', monthWithDay, next);
    case 'MMM':
      return monthName(names, 'short', monthWithDay, next);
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
    case 'X':
      return String(Math.floor(names.date.getTime() / 1000));
    case 'x':
      return String(names.date.getTime());
    case 'Z':
      return formatIsoOffset(offsetMinutesFromParts(names.date, zoned));
  }
}

function monthName(
  names: NameContext,
  width: 'long' | 'short',
  withDay: boolean,
  next: Part | undefined,
): string {
  const options: Intl.DateTimeFormatOptions = withDay
    ? { day: 'numeric', month: width }
    : { month: width };
  const parts = getFormatter(names.locale, withZone(options, names.timeZone)).formatToParts(
    names.date,
  );
  const index = parts.findIndex(part => part.type === 'month');
  const month = parts[index]?.value;
  if (month === undefined) {
    return '';
  }
  // Intl can split 月 from the month in Japanese and Chinese. Existing patterns may supply it.
  if (next?.kind === 'literal' && next.text.startsWith('月')) {
    return month.replace(/月$/, '');
  }
  const suffix = parts[index + 1];
  return suffix?.type === 'literal' && suffix.value === '月' ? month + suffix.value : month;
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

/** Offset from UTC as in ISO 8601 and RFC 3339, for example "+01:00", "-03:30" or "+00:00". */
export function formatIsoOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const hours = Math.floor(Math.abs(minutes) / 60);
  return `${sign}${pad(hours)}:${pad(Math.abs(minutes) % 60)}`;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
