import { describe, expect, it } from 'vitest';
import { compilePattern, formatIsoOffset, formatPattern } from './pattern';

const SATURDAY_EVENING = new Date('2026-12-12T22:41:07Z');
const EARLY_MORNING = new Date('2027-01-03T05:04:09Z');

const format = (pattern: string, date = SATURDAY_EVENING, locale = 'en-US'): string =>
  formatPattern(date, compilePattern(pattern), locale, 'UTC');

describe('formatPattern', () => {
  it.each(['UTC', 'Asia/Tokyo', 'America/New_York'])(
    'formats Unix time independently of %s',
    zone => {
      const pattern = compilePattern('X x [X] [x]');
      expect(formatPattern(new Date(1234567), pattern, 'en-US', zone)).toBe('1234 1234567 X x');
    },
  );

  it('rounds Unix seconds down before the epoch', () => {
    expect(format('X x', new Date(-1))).toBe('-1 -1');
    expect(format('X x', new Date(0))).toBe('0 0');
  });

  it.each(['X', 'x'])('refreshes %s every second unless escaped', token => {
    expect(compilePattern(token).showsSeconds).toBe(true);
    expect(compilePattern('[' + token + ']').showsSeconds).toBe(false);
  });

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

  it.each(['MMM', 'MMMM'])('keeps the month suffix for %s exactly once', token => {
    const japanese = (pattern: string) => format(pattern, SATURDAY_EVENING, 'ja-JP');
    expect(japanese(token)).toBe('12月');
    expect(japanese(`${token}D日`)).toBe('12月12日');
    expect(japanese(`${token}月D日`)).toBe('12月12日');
    expect(japanese(`${token}[月]`)).toBe('12月');
    expect(format(`${token}D日`, SATURDAY_EVENING, 'zh-CN')).toBe('12月12日');
    expect(format(`${token}[月]`, SATURDAY_EVENING, 'zh-CN')).toBe(
      format(token, SATURDAY_EVENING, 'zh-CN'),
    );
  });

  it('formats the ISO week number', () => {
    expect(format('[KW] W')).toBe('KW 50');
    expect(format('WW', EARLY_MORNING)).toBe('53');
  });

  it('keeps text in brackets and characters that are no tokens', () => {
    expect(format('[at] HH:mm, [x]')).toBe('at 22:41, x');
    expect(format('YYYY-MM-DDTHH:mm')).toBe('2026-12-12T22:41');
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
