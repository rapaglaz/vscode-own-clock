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

  it('splits a shift when the clock goes back across its start', () => {
    const zones = ['Asia/Jerusalem', 'Asia/Riyadh'];
    expect(shared('2026-10-24T22:30Z', '01:30-04:00', ...zones)).toBe(
      '2026-10-24T22:30Z 2026-10-24T23:00Z',
    );
    expect(shared('2026-10-24T23:00Z', '01:30-04:00', ...zones)).toBe(
      '2026-10-24T23:30Z 2026-10-25T01:00Z',
    );
  });

  it('ends a night shift at the jump when its end is skipped', () => {
    expect(shared('2026-03-26T23:59Z', '22:00-02:30', 'Asia/Jerusalem', 'Africa/Khartoum')).toBe(
      '2026-03-26T20:00Z 2026-03-27T00:00Z',
    );
  });

  it('keeps a shift continuous when both sides of the change are in hours', () => {
    expect(shared('2026-10-24T23:00Z', '00:30-04:00', 'Asia/Jerusalem', 'Asia/Riyadh')).toBe(
      '2026-10-24T21:30Z 2026-10-25T01:00Z',
    );
  });

  it.each([
    ['Australia/Lord_Howe', '2026-10-03T15:30Z', '02:15-04:00'],
    ['Australia/Lord_Howe', '2026-04-04T15:00Z', '01:45-03:00'],
    ['America/Santiago', '2026-09-06T04:00Z', '00:30-03:00'],
    ['America/Santiago', '2026-04-05T03:00Z', '22:00-23:30'],
    ['Europe/Berlin', '2026-03-29T01:00Z', '02:15-02:45'],
    ['Europe/Berlin', '2026-10-25T01:00Z', '02:15-02:45'],
  ])('matches every minute around the transition in %s at %s for %s', (zone, instant, hours) => {
    const schedules = schedulesOf(hours, [zone]);
    // Include Sundays to exercise the transition itself even in zones with Sunday weekends.
    for (const schedule of schedules.values()) schedule.weekend = [];
    for (let minute = -90; minute <= 90; minute++) {
      const time = Date.parse(instant) + minute * MINUTE_MS;
      const now = new Date(time);
      const range = nextSharedHours(now, schedules);
      const inside = range !== undefined && range.start <= time && time < range.end;
      expect(inside, now.toISOString()).toBe(
        workStatus(zonedParts(now, zone), schedules.get(zone)) === 'Within work hours',
      );
    }
  });

  // The dots of the tooltip and the range must never contradict each other.
  it.each([
    ['2026-12-22T10:00Z', '09:00-17:00', THREE],
    ['2026-03-06T10:00Z', '09:00-17:00', THREE],
    ['2026-10-23T10:00Z', '22:00-06:00', THREE],
    ['2026-03-27T10:00Z', '08:00-07:00', ['Europe/Berlin', 'Asia/Jerusalem']],
    // Kathmandu starts work at 03:15 UTC. Sample quarter hours to include that boundary.
    ['2026-04-03T10:00Z', '09:00-17:00', ['Australia/Lord_Howe', 'Asia/Kathmandu'], 15],
    ['2026-12-22T10:00Z', '09:00-17:00', ['Pacific/Kiritimati', 'Pacific/Honolulu']],
  ])('matches work status from %s for %s in %j', (from, workHours, zones, step = 30) => {
    const schedules = schedulesOf(workHours, zones);
    const start = Date.parse(from);
    const mismatches: string[] = [];
    for (let time = start; time < start + 5 * 24 * 60 * MINUTE_MS; time += step * MINUTE_MS) {
      const now = new Date(time);
      const range = nextSharedHours(now, schedules);
      const inRange = range !== undefined && time >= range.start && time < range.end;
      const allAtWork = zones.every(
        zone => workStatus(zonedParts(now, zone), schedules.get(zone)) === 'Within work hours',
      );
      if (inRange !== allAtWork) mismatches.push(now.toISOString());
    }
    expect(mismatches).toEqual([]);
  });
});
