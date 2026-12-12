import { describe, expect, it } from 'vitest';
import { applyFontStyle, isFontStyle } from './font-style';

const codePoints = (text: string): number[] => [...text].map(char => char.codePointAt(0) ?? 0);

describe('applyFontStyle', () => {
  it('returns the text unchanged for normal', () => {
    expect(applyFontStyle('Sat 22:41', 'normal')).toBe('Sat 22:41');
  });

  it.each([
    ['bold', 0x1d400, 0x1d419, 0x1d41a, 0x1d433],
    ['italic', 0x1d434, 0x1d44d, 0x1d44e, 0x1d467],
    ['boldItalic', 0x1d468, 0x1d481, 0x1d482, 0x1d49b],
  ] as const)('maps the range ends for %s', (style, upperA, upperZ, lowerA, lowerZ) => {
    expect(codePoints(applyFontStyle('AZaz', style))).toEqual([upperA, upperZ, lowerA, lowerZ]);
  });

  it('uses the Letterlike Symbols character for italic h', () => {
    expect(applyFontStyle('h', 'italic')).toBe('ℎ');
  });

  it('keeps digits from the UI font in all styles', () => {
    for (const style of ['bold', 'italic', 'boldItalic'] as const) {
      expect(applyFontStyle('22:41', style)).toBe('22:41');
    }
  });

  it('keeps unmapped characters', () => {
    expect(applyFontStyle(': – ą.', 'bold')).toBe(': – ą.');
  });

  it('keeps characters outside the BMP intact', () => {
    expect(applyFontStyle('🕐A', 'bold')).toBe('🕐' + String.fromCodePoint(0x1d400));
  });
});

describe('isFontStyle', () => {
  it('accepts all styles of the setting', () => {
    for (const style of ['normal', 'bold', 'italic', 'boldItalic']) {
      expect(isFontStyle(style)).toBe(true);
    }
  });

  it('rejects other values', () => {
    expect(isFontStyle('monospace')).toBe(false);
    expect(isFontStyle(undefined)).toBe(false);
  });
});
