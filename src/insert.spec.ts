import { describe, expect, it } from 'vitest';
import { insertChoices, parseInsertArgs, parseStoredFormat } from './insert';

describe('insertChoices', () => {
  it('puts the format of the clock first', () => {
    expect(insertChoices('HH:mm', ['iso', 'YYYY-MM-DD'])).toEqual(['HH:mm', 'iso', 'YYYY-MM-DD']);
  });

  it('removes duplicates and keeps the first position', () => {
    expect(insertChoices('iso', ['datetime', 'iso', 'datetime'])).toEqual(['iso', 'datetime']);
  });

  it('trims the formats, so that equal formats with spaces are duplicates', () => {
    expect(insertChoices(' iso ', ['iso', '  HH:mm'])).toEqual(['iso', 'HH:mm']);
  });

  it('removes empty formats', () => {
    expect(insertChoices('', ['', '   ', 'iso'])).toEqual(['iso']);
  });

  it('returns an empty list when there is no format', () => {
    expect(insertChoices('', [])).toEqual([]);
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
