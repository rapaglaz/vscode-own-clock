import { describe, expect, it, vi } from 'vitest';
import {
  effectiveTimeZone,
  formatAccessibleDateTime,
  formatDateTime,
  formatLongDate,
  formatMonthYear,
  formatIsoOffset,
  formatOffsetDifference,
  formatUtcOffset,
  formatZoneTime,
  isHourCycle,
  isPreset,
  isWeekStart,
  isoWeekOf,
  resolveExtraZones,
  resolveLocale,
  resolveTimeZone,
  resolveWeekStart,
  compileFormat,
  weekdayNames,
  zonedParts,
  zoneLabel,
  offsetMinutesFromParts,
} from './format';

// vitest.config.mts sets TZ=UTC, so local time is UTC here.
const SATURDAY_EVENING = new Date(2026, 11, 12, 22, 41, 7);
const EARLY_MORNING = new Date(2027, 0, 3, 5, 4, 9);

const format = (pattern: string, date = SATURDAY_EVENING, locale = 'en-US'): string =>
  formatDateTime(date, { format: pattern, locale });

describe('formatDateTime presets', () => {
  it('formats time with the clock of the locale', () => {
    expect(format('time', SATURDAY_EVENING, 'de-DE')).toBe('22:41');
    // ICU puts a narrow no-break space before AM/PM.
    expect(format('time')).toMatch(/^10:41\sPM$/);
  });

  it('formats datetime with weekday, date and time', () => {
    const text = format('datetime', SATURDAY_EVENING, 'de-DE');
    expect(text).toContain('Sa');
    expect(text).toContain('12');
    expect(text).toContain('22:41');
  });

  it('formats iso independent of the locale', () => {
    expect(format('iso', SATURDAY_EVENING, 'pl-PL')).toBe('2026-12-12 22:41');
  });

  it('formats rfc3339 with seconds and the offset, independent of the locale', () => {
    expect(format('rfc3339', SATURDAY_EVENING, 'pl-PL')).toBe('2026-12-12T22:41:07+00:00');
  });

  it('uses the time preset for an empty format', () => {
    expect(format('  ', SATURDAY_EVENING, 'de-DE')).toBe('22:41');
  });
});

describe('Gregorian calendar consistency', () => {
  it.each(['fa-IR', 'ar-SA', 'en-US-u-ca-islamic'])(
    'keeps localized dates and month names Gregorian for %s',
    locale => {
      const gregorian = new Intl.Locale(locale, { calendar: 'gregory' }).toString();
      const date = SATURDAY_EVENING;
      for (const pattern of ['D MMMM YYYY', 'MMM', 'datetime']) {
        expect(format(pattern, date, locale)).toBe(format(pattern, date, gregorian));
      }
      expect(formatAccessibleDateTime(date, { locale })).toBe(
        formatAccessibleDateTime(date, { locale: gregorian }),
      );
    },
  );
});

describe('formatDateTime hourCycle', () => {
  const withCycle = (
    pattern: string,
    hourCycle: 'auto' | '12h' | '24h',
    locale: string,
    date = SATURDAY_EVENING,
  ): string => formatDateTime(date, { format: pattern, locale, hourCycle });

  it('forces 24 hours in a 12 hour locale', () => {
    expect(withCycle('time', '24h', 'en-US')).toBe('22:41');
    expect(withCycle('datetime', '24h', 'en-US')).toContain('22:41');
  });

  it('shows midnight as 00 with 24 hours', () => {
    expect(withCycle('time', '24h', 'en-US', new Date(2026, 11, 12, 0, 5))).toBe('00:05');
  });

  it('forces 12 hours in a 24 hour locale', () => {
    expect(withCycle('time', '12h', 'de-DE')).toMatch(/^10:41\sPM$/);
  });

  it('follows the locale with auto', () => {
    expect(withCycle('time', 'auto', 'en-US')).toMatch(/^10:41\sPM$/);
    expect(withCycle('time', 'auto', 'de-DE')).toBe('22:41');
  });

  it('does not change patterns and the iso preset', () => {
    expect(withCycle('hh:mm A', '24h', 'en-US')).toBe('10:41 PM');
    expect(withCycle('HH:mm', '12h', 'en-US')).toBe('22:41');
    expect(withCycle('iso', '12h', 'en-US')).toBe('2026-12-12 22:41');
  });
});

describe('isHourCycle', () => {
  it('accepts only the values of the setting', () => {
    expect(isHourCycle('24h')).toBe(true);
    expect(isHourCycle('h23')).toBe(false);
    expect(isHourCycle(undefined)).toBe(false);
  });
});

describe('formatDateTime patterns', () => {
  it('formats padded numeric tokens', () => {
    expect(format('YYYY-MM-DD HH:mm:ss')).toBe('2026-12-12 22:41:07');
    expect(format('YY/MM/DD hh:mm:ss', EARLY_MORNING)).toBe('27/01/03 05:04:09');
  });

  it('formats unpadded numeric tokens', () => {
    expect(format('D.M. H:m:s', EARLY_MORNING)).toBe('3.1. 5:4:9');
  });

  it('formats 12 hour tokens with the day period', () => {
    expect(format('h:mm A')).toBe('10:41 PM');
    expect(format('hh A', new Date(2026, 11, 12, 0, 5))).toBe('12 AM');
  });

  it('formats weekday and month names of the locale', () => {
    expect(format('ddd, dddd')).toBe('Sat, Saturday');
    expect(format('MMM, MMMM')).toBe('Dec, December');
  });

  it('uses the month form for a day in the pattern', () => {
    expect(format('D MMMM', SATURDAY_EVENING, 'pl-PL')).toBe('12 grudnia');
    expect(format('MMMM YYYY', SATURDAY_EVENING, 'pl-PL')).toBe('grudzień 2026');
  });

  it('formats the ISO week number', () => {
    expect(format('[KW] W')).toBe('KW 50');
    expect(format('WW', EARLY_MORNING)).toBe('53');
  });

  it('keeps text in brackets and characters that are no tokens', () => {
    expect(format('[at] HH:mm, x')).toBe('at 22:41, x');
    expect(format('YYYY-MM-DDTHH:mm')).toBe('2026-12-12T22:41');
  });

  it('falls back to the default locale for an invalid locale', () => {
    expect(() => format('dddd HH:mm', SATURDAY_EVENING, 'de_DE')).not.toThrow();
  });
});

describe('formatDateTime offset token', () => {
  const zoned = (pattern: string, timeZone: string): string =>
    formatDateTime(SATURDAY_EVENING, { format: pattern, locale: 'en-US', timeZone });

  it('reads the wall clock only once for an RFC 3339 timestamp', ({ onTestFinished }) => {
    const readParts = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    onTestFinished(() => readParts.mockRestore());
    expect(zoned('rfc3339', 'Asia/Kathmandu')).toBe('2026-12-13T04:26:07+05:45');
    expect(readParts).toHaveBeenCalledOnce();
  });

  it('formats the offset of the time zone of the clock', () => {
    expect(zoned('rfc3339', 'Europe/Berlin')).toBe('2026-12-12T23:41:07+01:00');
    expect(zoned('rfc3339', 'America/New_York')).toBe('2026-12-12T17:41:07-05:00');
  });

  it('formats offsets which are not full hours', () => {
    expect(zoned('HH:mm Z', 'America/St_Johns')).toBe('19:11 -03:30');
    expect(zoned('HH:mm Z', 'Asia/Kathmandu')).toBe('04:26 +05:45');
  });

  it('follows daylight saving time', () => {
    const summer = new Date(2026, 6, 1, 12, 0, 0);
    expect(formatDateTime(summer, { format: 'Z', locale: '', timeZone: 'Europe/Berlin' })).toBe(
      '+02:00',
    );
  });

  it('keeps a Z in brackets as text', () => {
    expect(zoned('HH:mm[Z]', 'UTC')).toBe('22:41Z');
  });
});

describe('formatIsoOffset', () => {
  it.each([
    [0, '+00:00'],
    [60, '+01:00'],
    [-300, '-05:00'],
    [345, '+05:45'],
    [-210, '-03:30'],
    [840, '+14:00'],
  ])('formats %i minutes as %s', (minutes, text) => {
    expect(formatIsoOffset(minutes)).toBe(text);
  });
});

describe('compileFormat showsSeconds', () => {
  it('is false for the presets without seconds', () => {
    expect(compileFormat('time').showsSeconds).toBe(false);
    expect(compileFormat('datetime').showsSeconds).toBe(false);
    expect(compileFormat('iso').showsSeconds).toBe(false);
    expect(compileFormat('').showsSeconds).toBe(false);
  });

  it('is true for the rfc3339 preset', () => {
    expect(compileFormat('rfc3339').showsSeconds).toBe(true);
  });

  it('is true for a pattern with a seconds token', () => {
    expect(compileFormat('HH:mm:ss').showsSeconds).toBe(true);
    expect(compileFormat('H:m:s').showsSeconds).toBe(true);
  });

  it('ignores seconds inside brackets', () => {
    expect(compileFormat('[ss] HH:mm').showsSeconds).toBe(false);
  });
});

describe('isoWeekOf', () => {
  it.each([
    [new Date(2026, 11, 12), 50],
    // 2026 starts on a Thursday, so it has 53 weeks and 1 January 2027 still belongs to it.
    [new Date(2027, 0, 1), 53],
    [new Date(2027, 0, 4), 1],
    // 30 December 2024 is the Monday of week 1 of 2025.
    [new Date(2024, 11, 30), 1],
    [new Date(2021, 0, 1), 53],
    [new Date(2026, 0, 1), 1],
  ])('returns the week of %s', (date, week) => {
    expect(isoWeekOf(zonedParts(date, undefined))).toBe(week);
  });
});

describe('resolveLocale', () => {
  it('returns undefined for an empty value', () => {
    expect(resolveLocale('')).toBeUndefined();
  });

  it('returns the canonical tag', () => {
    expect(resolveLocale(' de-de ')).toBe('de-DE');
  });

  it('returns undefined for an invalid tag', () => {
    expect(resolveLocale('de_DE')).toBeUndefined();
  });
});

describe('formatLongDate', () => {
  it('formats the full date of the locale', () => {
    expect(formatLongDate(SATURDAY_EVENING, 'en-US')).toBe('Saturday, December 12, 2026');
  });
});

describe('isPreset', () => {
  it('accepts only preset names', () => {
    expect(isPreset('iso')).toBe(true);
    expect(isPreset('HH:mm')).toBe(false);
    expect(isPreset('toString')).toBe(false);
  });
});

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

describe('effectiveTimeZone', () => {
  it('returns the configured time zone', () => {
    expect(effectiveTimeZone('Asia/Tokyo')).toBe('Asia/Tokyo');
  });

  it('returns the time zone of the system for an empty or invalid value', () => {
    expect(effectiveTimeZone('')).toBe('UTC');
    expect(effectiveTimeZone('Mars/Olympus_Mons')).toBe('UTC');
  });
});

describe('formatDateTime timeZone', () => {
  const zoned = (pattern: string, timeZone: string, date = SATURDAY_EVENING): string =>
    formatDateTime(date, { format: pattern, locale: 'en-US', timeZone });

  it('formats a pattern in the time zone, also across the date line', () => {
    expect(zoned('YYYY-MM-DD HH:mm:ss', 'Asia/Tokyo')).toBe('2026-12-13 07:41:07');
    expect(zoned('YYYY-MM-DD HH:mm', 'America/New_York')).toBe('2026-12-12 17:41');
  });

  it('supports offsets which are not full hours', () => {
    expect(zoned('YYYY-MM-DD HH:mm', 'Asia/Kathmandu')).toBe('2026-12-13 04:26');
  });

  it('takes names from the same time zone as the numbers', () => {
    expect(zoned('dddd D MMMM', 'Asia/Tokyo')).toBe('Sunday 13 December');
    expect(zoned('h A', 'Asia/Tokyo')).toBe('7 AM');
  });

  it('takes the ISO week from the date in the time zone', () => {
    // Sunday 3 January 2027 in UTC is week 53 of 2026; in Tokyo it is already Monday, week 1.
    const sundayNight = new Date(Date.UTC(2027, 0, 3, 22, 0));
    expect(zoned('W', 'UTC', sundayNight)).toBe('53');
    expect(zoned('W', 'Asia/Tokyo', sundayNight)).toBe('1');
  });

  it('formats the presets in the time zone', () => {
    expect(zoned('iso', 'Asia/Tokyo')).toBe('2026-12-13 07:41');
    expect(
      formatDateTime(SATURDAY_EVENING, { format: 'time', locale: 'de-DE', timeZone: 'Asia/Tokyo' }),
    ).toBe('07:41');
  });

  it('follows daylight saving time', () => {
    // 8 March 2026: New York jumps from 01:59 EST to 03:00 EDT.
    expect(zoned('HH:mm', 'America/New_York', new Date(Date.UTC(2026, 2, 8, 6, 59)))).toBe('01:59');
    expect(zoned('HH:mm', 'America/New_York', new Date(Date.UTC(2026, 2, 8, 7, 0)))).toBe('03:00');
  });

  it('falls back to the time zone of the system for an invalid value', () => {
    expect(zoned('HH:mm', 'Mars/Olympus_Mons')).toBe('22:41');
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

describe('formatOffsetDifference', () => {
  it.each([
    [0, '±0 h'],
    [480, '+8 h'],
    [-360, '-6 h'],
    [345, '+5 h 45 min'],
    [-330, '-5 h 30 min'],
  ])('formats %i minutes as %s', (minutes, text) => {
    expect(formatOffsetDifference(minutes)).toBe(text);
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

describe('formatZoneTime', () => {
  it('formats weekday and time in the time zone', () => {
    const text = formatZoneTime(SATURDAY_EVENING, {
      locale: 'en-GB',
      hourCycle: '24h',
      timeZone: 'Asia/Tokyo',
    });
    expect(text).toContain('Sun');
    expect(text).toContain('07:41');
  });
});

describe('formatLongDate timeZone', () => {
  it('formats the full date in the time zone', () => {
    expect(formatLongDate(SATURDAY_EVENING, 'en-US', 'Asia/Tokyo')).toBe(
      'Sunday, December 13, 2026',
    );
  });
});

describe('resolveExtraZones', () => {
  it('returns canonical names without invalid entries and duplicates', () => {
    expect(
      resolveExtraZones('UTC', [
        'asia/tokyo',
        'Mars/Olympus_Mons',
        'Asia/Tokyo',
        ' America/New_York ',
      ]),
    ).toEqual(['Asia/Tokyo', 'America/New_York']);
  });

  it('leaves out the time zone of the clock', () => {
    expect(resolveExtraZones('Europe/Berlin', ['europe/berlin', 'UTC'])).toEqual(['UTC']);
  });
});

describe('formatAccessibleDateTime', () => {
  it('formats a full sentence of the locale', () => {
    // ICU puts a narrow no-break space before AM/PM.
    expect(formatAccessibleDateTime(SATURDAY_EVENING, { locale: 'en-US' })).toMatch(
      /^Saturday, December 12, 2026 at 10:41\sPM$/,
    );
    expect(formatAccessibleDateTime(SATURDAY_EVENING, { locale: 'de-DE' })).toBe(
      'Samstag, 12. Dezember 2026 um 22:41',
    );
  });

  it('follows the hour cycle and the time zone of the clock', () => {
    expect(
      formatAccessibleDateTime(SATURDAY_EVENING, {
        locale: 'en-US',
        hourCycle: '24h',
        timeZone: 'Asia/Tokyo',
      }),
    ).toBe('Sunday, December 13, 2026 at 07:41');
  });
});

describe('weekdayNames', () => {
  it('returns the short names from Monday to Sunday', () => {
    expect(weekdayNames('en-US')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(weekdayNames('de-DE')).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);
  });

  it('starts on the given first day', () => {
    expect(weekdayNames('en-US', 7)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(weekdayNames('en-US', 6)).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  });
});

describe('resolveWeekStart', () => {
  it('returns Monday for monday, also in a locale with weeks from Sunday', () => {
    expect(resolveWeekStart('monday', 'en-US')).toBe(1);
    expect(resolveWeekStart('monday', 'ar-EG')).toBe(1);
  });

  it('takes the first day from the locale with default', () => {
    expect(resolveWeekStart('default', 'en-US')).toBe(7);
    expect(resolveWeekStart('default', 'de-DE')).toBe(1);
    expect(resolveWeekStart('default', 'pl-PL')).toBe(1);
    expect(resolveWeekStart('default', 'ar-EG')).toBe(6);
  });

  it('uses the default locale for an invalid locale', () => {
    const fallback = resolveWeekStart('default', '');
    expect(resolveWeekStart('default', 'de_DE')).toBe(fallback);
    expect(fallback).toBeGreaterThanOrEqual(1);
    expect(fallback).toBeLessThanOrEqual(7);
  });
});

describe('isWeekStart', () => {
  it('accepts only the values of the setting', () => {
    for (const value of ['default', 'monday']) {
      expect(isWeekStart(value)).toBe(true);
    }
    for (const value of ['auto', 'sunday', 'saturday', 'Monday', '', 1, undefined]) {
      expect(isWeekStart(value)).toBe(false);
    }
  });
});

describe('formatMonthYear', () => {
  it('uses the standalone form of the month', () => {
    expect(formatMonthYear(2026, 12, 'en-US')).toBe('December 2026');
    expect(formatMonthYear(2026, 12, 'pl-PL')).toBe('grudzień 2026');
  });
});

describe('formatUtcOffset', () => {
  it.each([
    [0, 'UTC'],
    [60, 'UTC+1'],
    [-300, 'UTC-5'],
    [345, 'UTC+5:45'],
    [-210, 'UTC-3:30'],
  ])('formats %i minutes as %s', (minutes, text) => {
    expect(formatUtcOffset(minutes)).toBe(text);
  });
});
