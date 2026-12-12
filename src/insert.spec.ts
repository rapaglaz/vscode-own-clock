import { describe, expect, it } from 'vitest';
import { insertSections, parseInsertArgs, parseStoredFormat } from './insert';

describe('insertSections', () => {
  it('separates the format of the clock from the other formats', () => {
    expect(insertSections('HH:mm', ['iso', 'YYYY-MM-DD'])).toEqual({
      clock: 'HH:mm',
      formats: ['iso', 'YYYY-MM-DD'],
    });
  });

  it('shows the format of the clock only in its own section', () => {
    expect(insertSections('iso', ['datetime', 'iso'])).toEqual({
      clock: 'iso',
      formats: ['datetime'],
    });
  });

  it('removes duplicates and keeps the first position', () => {
    expect(insertSections('time', ['iso', 'datetime', 'iso']).formats).toEqual(['iso', 'datetime']);
  });

  it('trims the formats, so that equal formats with spaces are duplicates', () => {
    expect(insertSections(' iso ', ['iso', '  HH:mm'])).toEqual({
      clock: 'iso',
      formats: ['HH:mm'],
    });
  });

  it('removes empty formats', () => {
    expect(insertSections('time', ['', '   ', 'iso']).formats).toEqual(['iso']);
  });

  it('uses the default preset for an empty clock format, the same as the clock', () => {
    expect(insertSections('  ', ['time', 'iso'])).toEqual({ clock: 'time', formats: ['iso'] });
  });

  it('returns no other formats for an empty list', () => {
    expect(insertSections('time', [])).toEqual({ clock: 'time', formats: [] });
  });
});

describe('parseInsertArgs', () => {
  it('reads the format of a keybinding', () => {
    expect(parseInsertArgs({ format: 'YYYY-MM-DD' })).toBe('YYYY-MM-DD');
  });

  it('trims the format', () => {
    expect(parseInsertArgs({ format: '  iso ' })).toBe('iso');
  });

  it('returns undefined without arguments', () => {
    expect(parseInsertArgs(undefined)).toBeUndefined();
    expect(parseInsertArgs(null)).toBeUndefined();
  });

  it('returns undefined for invalid arguments', () => {
    expect(parseInsertArgs('iso')).toBeUndefined();
    expect(parseInsertArgs({})).toBeUndefined();
    expect(parseInsertArgs({ format: 42 })).toBeUndefined();
    expect(parseInsertArgs({ format: '   ' })).toBeUndefined();
  });
});

describe('parseStoredFormat', () => {
  it('reads a stored format', () => {
    expect(parseStoredFormat('[KW] W')).toBe('[KW] W');
  });

  it('trims the format', () => {
    expect(parseStoredFormat('  DD.MM.YYYY ')).toBe('DD.MM.YYYY');
  });

  it('returns undefined for an empty format', () => {
    expect(parseStoredFormat('')).toBeUndefined();
    expect(parseStoredFormat('   ')).toBeUndefined();
  });

  it('returns undefined for values which are not strings', () => {
    expect(parseStoredFormat(undefined)).toBeUndefined();
    expect(parseStoredFormat(42)).toBeUndefined();
    expect(parseStoredFormat({ format: 'iso' })).toBeUndefined();
  });
});
