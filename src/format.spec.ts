import { describe, expect, it } from 'vitest';
import {
  formatDateTime,
  formatLongDate,
  isHourCycle,
  isPreset,
  isoWeek,
  resolveLocale,
  showsSeconds,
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

  it('uses the time preset for an empty format', () => {
    expect(format('  ', SATURDAY_EVENING, 'de-DE')).toBe('22:41');
  });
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

describe('showsSeconds', () => {
  it('is false for all presets', () => {
    expect(showsSeconds('time')).toBe(false);
    expect(showsSeconds('datetime')).toBe(false);
    expect(showsSeconds('iso')).toBe(false);
    expect(showsSeconds('')).toBe(false);
  });

  it('is true for a pattern with a seconds token', () => {
    expect(showsSeconds('HH:mm:ss')).toBe(true);
    expect(showsSeconds('H:m:s')).toBe(true);
  });

  it('ignores seconds inside brackets', () => {
    expect(showsSeconds('[ss] HH:mm')).toBe(false);
  });
});

describe('isoWeek', () => {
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
    expect(isoWeek(date)).toBe(week);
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
