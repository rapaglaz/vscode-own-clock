import { describe, expect, it } from 'vitest';
import { parseColor } from './color';

describe('parseColor', () => {
  it('returns the default for an empty value', () => {
    expect(parseColor('')).toEqual({ kind: 'default' });
    expect(parseColor('   ')).toEqual({ kind: 'default' });
  });

  it('accepts 3, 4, 6 and 8 digit hex colors', () => {
    expect(parseColor('#fff')).toEqual({ kind: 'hex', value: '#fff' });
    expect(parseColor('#fff8')).toEqual({ kind: 'hex', value: '#fff8' });
    expect(parseColor('#9cdcfe')).toEqual({ kind: 'hex', value: '#9cdcfe' });
    expect(parseColor(' #9CDCFE80 ')).toEqual({ kind: 'hex', value: '#9CDCFE80' });
  });

  it('falls back to the default for an invalid hex color', () => {
    expect(parseColor('#9cdcf')).toEqual({ kind: 'default' });
    expect(parseColor('#ff')).toEqual({ kind: 'default' });
    expect(parseColor('#gggggg')).toEqual({ kind: 'default' });
  });

  it('treats other values as theme color ids', () => {
    expect(parseColor('statusBar.foreground')).toEqual({
      kind: 'theme',
      id: 'statusBar.foreground',
    });
  });

  it('rejects values with whitespace inside', () => {
    expect(parseColor('status bar')).toEqual({ kind: 'default' });
  });
});
