import { describe, expect, it } from 'vitest';
import { normalizeConfig } from '../config/normalize';
import { zonedParts } from './time-zone';
import { nextSharedHours, resolveSchedules, workStatus } from './work-hours';

const MINUTE_MS = 60_000;

const schedulesOf = (workHours: string, zones: readonly string[]) =>
  resolveSchedules(normalizeConfig({ workHours }), new Map(zones.map(zone => [zone, zone])));

const shared = (now: string, workHours: string, ...zones: string[]) => {
  const range = nextSharedHours(new Date(now), schedulesOf(workHours, zones));
  return (
    range &&
    [range.start, range.end].map(time => new Date(time).toISOString().slice(0, 16) + 'Z').join(' ')
  );
};

const THREE = ['Europe/Berlin', 'Europe/London', 'America/New_York'] as const;

describe('nextSharedHours', () => {
  it.each([
    ['before the range', '2026-12-22T10:00Z', '2026-12-22T14:00Z 2026-12-22T16:00Z'],
    ['during the range', '2026-12-22T15:00Z', '2026-12-22T14:00Z 2026-12-22T16:00Z'],
    ['in its last minute', '2026-12-22T15:59Z', '2026-12-22T14:00Z 2026-12-22T16:00Z'],
    ['at its excluded end', '2026-12-22T16:00Z', '2026-12-23T14:00Z 2026-12-23T16:00Z'],
    ['after the range on Friday', '2026-12-18T17:00Z', '2026-12-21T14:00Z 2026-12-21T16:00Z'],
    ['at the weekend', '2026-12-19T12:00Z', '2026-12-21T14:00Z 2026-12-21T16:00Z'],
  ])('finds the current or next range %s', (_, now, expected) => {
    expect(shared(now, '09:00-17:00', ...THREE)).toBe(expected);
  });

  it('finds nothing when the ranges only touch', () => {
    expect(shared('2026-12-22T10:00Z', '09:00-17:00', 'Europe/Berlin', 'Asia/Tokyo')).toBe(
      undefined,
    );
  });

  it('finds a range that starts with a daylight saving time change in the next days', () => {
    expect(shared('2026-03-27T10:00Z', '09:00-17:00', 'Europe/Berlin', 'Asia/Tokyo')).toBe(
      '2026-03-30T07:00Z 2026-03-30T08:00Z',
    );
  });

  it('follows the different dates of the change in the USA and in Europe', () => {
    // Berlin 15:00, then 14:00 after the change in the USA, then 15:00 again.
    expect(shared('2026-03-06T10:00Z', '09:00-17:00', ...THREE)).toBe(
      '2026-03-06T14:00Z 2026-03-06T16:00Z',
    );
    expect(shared('2026-03-09T10:00Z', '09:00-17:00', ...THREE)).toBe(
      '2026-03-09T13:00Z 2026-03-09T16:00Z',
    );
    expect(shared('2026-03-30T10:00Z', '09:00-17:00', ...THREE)).toBe(
      '2026-03-30T13:00Z 2026-03-30T15:00Z',
    );
  });

  it('skips the weekend of every territory', () => {
    const zones = ['Europe/Berlin', 'Asia/Jerusalem'];
    // Friday and Saturday are the weekend in Israel, Saturday and Sunday in Germany.
    expect(shared('2026-12-18T07:00Z', '09:00-17:00', ...zones)).toBe(
      '2026-12-21T08:00Z 2026-12-21T15:00Z',
    );
  });

  it('counts an overnight shift to the day of its start', () => {
    const zones = ['Europe/Berlin', 'Europe/London'];
    // The Friday shift still runs on Saturday morning, the next one starts on Monday.
    expect(shared('2026-12-19T02:00Z', '22:00-06:00', ...zones)).toBe(
      '2026-12-18T22:00Z 2026-12-19T05:00Z',
    );
    expect(shared('2026-12-19T05:00Z', '22:00-06:00', ...zones)).toBe(
      '2026-12-21T22:00Z 2026-12-22T05:00Z',
    );
  });

  // The dots of the tooltip and the range must never contradict each other.
  it.each([
    ['2026-12-22T10:00Z', '09:00-17:00', THREE],
    ['2026-03-06T10:00Z', '09:00-17:00', THREE],
    ['2026-10-23T10:00Z', '22:00-06:00', THREE],
    ['2026-03-27T10:00Z', '08:00-07:00', ['Europe/Berlin', 'Asia/Jerusalem']],
    ['2026-04-03T10:00Z', '09:00-17:00', ['Australia/Lord_Howe', 'Asia/Kathmandu']],
    ['2026-12-22T10:00Z', '09:00-17:00', ['Pacific/Kiritimati', 'Pacific/Honolulu']],
  ])('agrees with the status of every zone from %s with %s', (from, workHours, zones) => {
    const schedules = schedulesOf(workHours, zones);
    const start = Date.parse(from);
    const mismatches: string[] = [];
    for (let time = start; time < start + 5 * 24 * 60 * MINUTE_MS; time += 5 * MINUTE_MS) {
      const now = new Date(time);
      const range = nextSharedHours(now, schedules);
      const inRange = range !== undefined && time >= range.start && time < range.end;
      const allAtWork = zones.every(
        zone => workStatus(zonedParts(now, zone), schedules.get(zone)) === 'In hours',
      );
      if (inRange !== allAtWork) mismatches.push(now.toISOString());
    }
    expect(mismatches).toEqual([]);
  });
});
