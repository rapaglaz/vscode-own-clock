import { describe, expect, it } from 'vitest';
import {
  configuredZoneName,
  CURRENT_ZONE_NAMES,
  effectiveTimeZone,
  offsetMinutesFromParts,
  resolveComparisonZones,
  resolveTimeZone,
  zonedParts,
  zoneLabel,
  offsetPeriods,
} from './time-zone';
import { TIME_ZONE_TERRITORIES } from './time-zone-territories';

// vitest.config.mts sets TZ=UTC, so local time is UTC here.
const SATURDAY_EVENING = new Date(2026, 11, 12, 22, 41, 7);

describe('resolveTimeZone', () => {
  it('returns undefined for an empty value', () => {
    expect(resolveTimeZone('')).toBeUndefined();
    expect(resolveTimeZone('   ')).toBeUndefined();
  });

  it('returns the canonical IANA name', () => {
    expect(resolveTimeZone(' europe/berlin ')).toBe('Europe/Berlin');
    expect(resolveTimeZone('UTC')).toBe('UTC');
  });

  it('returns undefined for an unknown time zone', () => {
    expect(resolveTimeZone('Mars/Olympus_Mons')).toBeUndefined();
  });
});

describe('configuredZoneName', () => {
  it('keeps the spelling selected in Settings', () => {
    expect(configuredZoneName(' europe/kiev ', 'Europe/Kiev')).toBe('Europe/Kiev');
    expect(configuredZoneName('Asia/Kolkata', 'Asia/Calcutta')).toBe('Asia/Kolkata');
  });

  it('replaces an outdated name of ICU without a configured name', () => {
    expect(configuredZoneName('', 'Europe/Kiev')).toBe('Europe/Kyiv');
    expect(configuredZoneName('', 'Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(configuredZoneName('', 'Europe/Berlin')).toBe('Europe/Berlin');
  });
});

describe('CURRENT_ZONE_NAMES', () => {
  it.each(Object.entries(CURRENT_ZONE_NAMES))(
    'maps the ICU name %s to %s, a known name of the same zone',
    (icuName, currentName = '') => {
      expect(TIME_ZONE_TERRITORIES).toHaveProperty([currentName]);
      expect(resolveTimeZone(currentName)).toBe(icuName);
    },
  );
});

describe('effectiveTimeZone', () => {
  it('returns the configured time zone', () => {
    expect(effectiveTimeZone('Asia/Tokyo')).toBe('Asia/Tokyo');
  });

  it('returns the time zone of the system for an empty or invalid value', () => {
    expect(effectiveTimeZone('')).toBe('UTC');
    expect(effectiveTimeZone('Mars/Olympus_Mons')).toBe('UTC');
  });
});

describe('zonedParts', () => {
  it('returns the wall clock of the time zone with hours 0-23', () => {
    const midnight = new Date(Date.UTC(2026, 11, 12, 15, 0, 5));
    expect(zonedParts(midnight, 'Asia/Tokyo')).toEqual({
      year: 2026,
      month: 12,
      day: 13,
      hour: 0,
      minute: 0,
      second: 5,
    });
  });

  it('uses the time zone of the system without a time zone', () => {
    expect(zonedParts(SATURDAY_EVENING, undefined)).toEqual({
      year: 2026,
      month: 12,
      day: 12,
      hour: 22,
      minute: 41,
      second: 7,
    });
  });
});

describe('offsetMinutesFromParts', () => {
  it.each([
    ['Europe/Berlin', new Date(Date.UTC(2026, 0, 15, 12)), 60],
    ['Europe/Berlin', new Date(Date.UTC(2026, 6, 15, 12)), 120],
    ['America/New_York', new Date(Date.UTC(2026, 0, 15, 12)), -300],
    ['Asia/Kathmandu', new Date(Date.UTC(2026, 0, 15, 12)), 345],
    ['UTC', new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 999)), 0],
  ])('returns the offset of %s at %s', (timeZone, date, offset) => {
    expect(offsetMinutesFromParts(date, zonedParts(date, timeZone))).toBe(offset);
  });
});

describe('zoneLabel', () => {
  it.each([
    ['America/New_York', 'New York'],
    ['America/Argentina/Buenos_Aires', 'Buenos Aires'],
    ['UTC', 'UTC'],
    ['Etc/GMT+5', 'GMT+5'],
  ])('labels %s as %s', (timeZone, label) => {
    expect(zoneLabel(timeZone)).toBe(label);
  });
});

describe('resolveComparisonZones', () => {
  it('returns canonical names without invalid entries and duplicates', () => {
    expect(
      resolveComparisonZones('UTC', [
        'asia/tokyo',
        'Mars/Olympus_Mons',
        'Asia/Tokyo',
        ' America/New_York ',
      ]),
    ).toEqual(
      new Map([
        ['Asia/Tokyo', 'Asia/Tokyo'],
        ['America/New_York', 'America/New_York'],
      ]),
    );
  });

  it('leaves out the time zone of the clock', () => {
    expect(resolveComparisonZones('Europe/Berlin', ['europe/berlin', 'UTC'])).toEqual(
      new Map([['UTC', 'UTC']]),
    );
  });
});

describe('offsetPeriods', () => {
  it('keeps one period on ordinary days', () => {
    const start = Date.parse('2026-12-22T00:00Z');
    const end = Date.parse('2026-12-29T00:00Z');
    expect(offsetPeriods(start, end, 'Asia/Tokyo')).toEqual([{ start, end, offset: 540 }]);
  });

  it.each([
    ['Europe/Berlin', '2026-03-29T01:00Z', 60, 120],
    ['Europe/Berlin', '2026-10-25T01:00Z', 120, 60],
    ['Australia/Lord_Howe', '2026-10-03T15:30Z', 630, 660],
    ['America/Santiago', '2026-09-06T04:00Z', -240, -180],
    ['America/Santiago', '2026-04-05T03:00Z', -180, -240],
  ] as const)('finds the exact change in %s at %s', (zone, instant, before, after) => {
    const change = Date.parse(instant);
    const start = change - 123 * 60_000;
    const end = change + 86_400_000;
    expect(offsetPeriods(start, end, zone)).toEqual([
      { start, end: change, offset: before },
      { start: change, end, offset: after },
    ]);
  });

  it('uses the new offset only from the transition onward at the search boundaries', () => {
    const zone = 'Europe/Berlin';
    const change = Date.parse('2026-10-25T01:00Z');
    const start = change - 60_000;
    const end = change + 60_000;
    expect(offsetPeriods(start, change, zone)).toEqual([{ start, end: change, offset: 120 }]);
    expect(offsetPeriods(change, end, zone)).toEqual([{ start: change, end, offset: 60 }]);
  });
});
