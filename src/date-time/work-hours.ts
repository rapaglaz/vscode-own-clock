import type { ClockConfig } from '../config/types';
import { resolveWeekend } from './format';
import { zoneTerritory, type ZonedParts } from './time-zone';

type Schedule = { start: number; end: number; weekend: readonly number[] };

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
