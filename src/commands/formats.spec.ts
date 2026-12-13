import { describe, expect, it } from 'vitest';
import { insertSections, parseFormatArgs, parseStoredFormat, resolveCopyFormat } from './formats';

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

describe('parseFormatArgs', () => {
  it('reads the format of a keybinding', () => {
    expect(parseFormatArgs({ format: 'YYYY-MM-DD' })).toBe('YYYY-MM-DD');
  });

  it('trims the format', () => {
    expect(parseFormatArgs({ format: '  iso ' })).toBe('iso');
  });

  it('returns undefined without arguments', () => {
    expect(parseFormatArgs(undefined)).toBeUndefined();
    expect(parseFormatArgs(null)).toBeUndefined();
  });

  it('returns undefined for invalid arguments', () => {
    expect(parseFormatArgs('iso')).toBeUndefined();
    expect(parseFormatArgs({})).toBeUndefined();
    expect(parseFormatArgs({ format: 42 })).toBeUndefined();
    expect(parseFormatArgs({ format: '   ' })).toBeUndefined();
  });
});

describe('resolveCopyFormat', () => {
  it('prefers the copy format', () => {
    expect(resolveCopyFormat('HH:mm', 'rfc3339')).toBe('rfc3339');
  });

  it('uses the format of the clock for an empty copy format', () => {
    expect(resolveCopyFormat(' HH:mm ', '  ')).toBe('HH:mm');
  });

  it('uses the default preset when both formats are empty, the same as the clock', () => {
    expect(resolveCopyFormat('', '')).toBe('time');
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
