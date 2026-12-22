import type { ClockConfig } from '../config/types';
import { resolveWeekend } from './format';
import { zonedInstant, zonedParts, zoneTerritory, type ZonedParts } from './time-zone';

type Schedule = { start: number; end: number; weekend: readonly number[] };

/** Two instants in milliseconds; the end is excluded. */
export type TimeRange = { start: number; end: number };

const DAY_MS = 86_400_000;
// Today and the next six days, so that the weekday name of a later range is never ambiguous.
const LAST_DAY = 6;

function minutes(value: string) {
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
}

export function resolveSchedules(config: ClockConfig, zones: ReadonlyMap<string, string>) {
  const schedules = new Map<string, Schedule>();
  const hours = config.workHours;
  if (!hours) return schedules;
  const start = minutes(hours);
  const end = minutes(hours.slice(6));
  for (const [id, name] of zones) {
    schedules.set(id, { start, end, weekend: resolveWeekend(zoneTerritory(name, id)) });
  }
  return schedules;
}

export function workStatus(parts: ZonedParts, schedule?: Schedule) {
  if (!schedule) return undefined;
  const { start, end, weekend } = schedule;
  const now = parts.hour * 60 + parts.minute;
  const overnight = start > end;
  const inside = overnight ? now >= start || now < end : now >= start && now < end;
  if (!inside) return 'Outside hours';
  // Count the early part of an overnight shift against the previous local calendar day.
  const day = parts.day - (overnight && now < end ? 1 : 0);
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, day)).getUTCDay() || 7;
  return weekend.includes(weekday) ? 'Outside hours' : 'In hours';
}

/**
 * The current or next range in which every zone is at work, or undefined without one in the next
 * days. Follows the same rules as `workStatus`.
 */
export function nextSharedHours(
  now: Date,
  schedules: ReadonlyMap<string, Schedule>,
): TimeRange | undefined {
  let shared: TimeRange[] | undefined;
  for (const [timeZone, schedule] of schedules) {
    const next = shifts(now, timeZone, schedule);
    shared = shared ? intersect(shared, next) : next;
  }
  return shared?.find(({ end }) => end > now.getTime());
}

/** Shifts of one zone in order. Yesterday is included for an overnight shift that still runs. */
function shifts(now: Date, timeZone: string, { start, end, weekend }: Schedule): TimeRange[] {
  const { year, month, day } = zonedParts(now, timeZone);
  const today = Date.UTC(year, month - 1, day);
  const result: TimeRange[] = [];
  for (let offset = -1; offset <= LAST_DAY; offset++) {
    // Local dates as UTC, so that every day has 24 hours. zonedInstant applies the real offset.
    const date = today + offset * DAY_MS;
    if (weekend.includes(new Date(date).getUTCDay() || 7)) continue;
    const endDate = start > end ? date + DAY_MS : date;
    result.push({
      start: zonedInstant(date + start * 60_000, timeZone),
      end: zonedInstant(endDate + end * 60_000, timeZone),
    });
  }
  return result;
}

function intersect(a: readonly TimeRange[], b: readonly TimeRange[]): TimeRange[] {
  return a.flatMap(first =>
    b
      .map(second => ({
        start: Math.max(first.start, second.start),
        end: Math.min(first.end, second.end),
      }))
      .filter(({ start, end }) => start < end),
  );
}
