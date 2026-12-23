import { describe, expect, it } from 'vitest';
import { parseTimestamp, unquote } from './timestamp';

const iso = (value: string) => {
  const result = parseTimestamp(value);
  return 'date' in result ? result.date.toISOString() : result.error;
};

describe('parseTimestamp', () => {
  it.each([
    ['1797332400', '2026-12-15T11:00:00.000Z'],
    ['1797332400.5', '2026-12-15T11:00:00.500Z'],
    ['1797332400123', '2026-12-15T11:00:00.123Z'],
    ['"1797332400",', '2026-12-15T11:00:00.000Z'],
    ['2026-12-15T11:00:00Z', '2026-12-15T11:00:00.000Z'],
    ['2026-12-15 12:00+01:00', '2026-12-15T11:00:00.000Z'],
    ['2026-12-15T06:00:00.123456-0500', '2026-12-15T11:00:00.123Z'],
    ["'2026-12-15t16:45:00+05:45'", '2026-12-15T11:00:00.000Z'],
    ['2028-02-29T00:00:00+01', '2028-02-28T23:00:00.000Z'],
    ['2026-12-15 12:00:00 +01:00', '2026-12-15T11:00:00.000Z'],
    ['2026-12-15 12:00:00 +0100', '2026-12-15T11:00:00.000Z'],
    ['0001-01-01T00:00:00Z', '0001-01-01T00:00:00.000Z'],
    ['0099-12-31T23:00:00-01:00', '0100-01-01T00:00:00.000Z'],
  ])('reads %s', (value, expected) => {
    expect(iso(value)).toBe(expected);
  });

  it.each(['', 'tomorrow', '2026-12-15', '12345678', '17973324001', '-1797332400'])(
    'does not recognize "%s"',
    value => {
      expect(iso(value)).toMatch(/^Use Unix/);
    },
  );

  it('asks for an offset', () => {
    expect(iso('2026-12-15T12:00:00')).toMatch(/^Add Z/);
  });

  it.each([
    '2026-02-30T12:00Z',
    '2026-13-01T12:00Z',
    '2026-12-15T24:00Z',
    '2026-12-15T12:60Z',
    '2026-12-15T12:00+24:00',
    '2026-12-15T12:00+01:60',
  ])('rejects %s', value => {
    expect(iso(value)).toMatch(/does not exist/);
  });

  it('removes only matching quotes', () => {
    expect(unquote(' `1` ;')).toBe('1');
    expect(unquote('"1')).toBe('"1');
  });
});
