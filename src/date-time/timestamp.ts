export type Timestamp = { date: Date } | { error: string };

const SECONDS = /^\d{9,10}(\.\d+)?$/;
const MILLISECONDS = /^\d{12,13}$/;
// A year outside 0000 to 9999 has a sign and six digits, for example +010000 in a copied row.
const ISO =
  /^(\d{4}|[+-]\d{6})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,](\d+))?)? ?(Z|([+-])(\d\d)(?::?(\d\d)(?::(\d\d))?)?)?$/i;
const UNKNOWN = 'Use Unix seconds, Unix milliseconds or ISO 8601.';
const NOT_EXISTING = 'This date or time does not exist.';
// One day inside the limits of Date, so that the local time is a valid Date in every time zone.
const MAX_TIME = 8.64e15 - 86_400_000;

/** A selection in code or JSON often includes quotes or a trailing comma. */
export function unquote(value: string): string {
  // Trimmed in two steps, because a pattern with leading spaces backtracks on long runs of them.
  return value
    .trim()
    .replace(/[,;]$/, '')
    .trim()
    .replace(/^(["'`])(.*)\1$/, '$2')
    .trim();
}

/** Reads Unix seconds, Unix milliseconds or ISO 8601 with `Z` or an offset. */
export function parseTimestamp(value: string): Timestamp {
  const text = unquote(value);
  if (SECONDS.test(text)) return { date: new Date(Math.floor(Number(text) * 1_000)) };
  if (MILLISECONDS.test(text)) return { date: new Date(Number(text)) };
  const match = ISO.exec(text);
  if (!match) return { error: UNKNOWN };
  const [, year, month, day, hour, minute, second = '0', fraction = '', zone, sign] = match;
  // Offsets before standard time can have seconds, for example +00:53:28 in a copied row.
  const [offsetHours = 0, offsetMinutes = 0, offsetSeconds = 0] = match
    .slice(10, 13)
    .map(part => Number(part ?? 0));
  // Without an offset the time zone is unknown, and a guess would show a wrong moment.
  if (!zone) return { error: 'Add Z or an offset, for example +01:00.' };
  const fields = [year, month, day, hour, minute, second].map(Number);
  const [y = 0, mo = 0, d = 0, h = 0, mi = 0, s = 0] = fields;
  // Not Date.UTC, which reads the years 0 to 99 as 1900 to 1999.
  const wallClock = new Date(0);
  wallClock.setUTCFullYear(y, mo - 1, d);
  wallClock.setUTCHours(h, mi, s, Number(fraction.slice(0, 3).padEnd(3, '0')));
  // The setters roll 30 February over to March, so the fields are compared again.
  const read = [
    wallClock.getUTCFullYear(),
    wallClock.getUTCMonth() + 1,
    wallClock.getUTCDate(),
    wallClock.getUTCHours(),
    wallClock.getUTCMinutes(),
    wallClock.getUTCSeconds(),
  ];
  if (
    read.some((part, index) => part !== fields[index]) ||
    offsetHours > 23 ||
    offsetMinutes > 59 ||
    offsetSeconds > 59
  ) {
    return { error: NOT_EXISTING };
  }
  const offset =
    (sign === '-' ? -1 : 1) * (offsetHours * 3_600 + offsetMinutes * 60 + offsetSeconds);
  const time = wallClock.getTime() - offset * 1_000;
  if (Math.abs(time) > MAX_TIME) return { error: NOT_EXISTING };
  return { date: new Date(time) };
}
