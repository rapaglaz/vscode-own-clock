import { describe, expect, it } from 'vitest';
import { applyFontStyle, isFontStyle } from './font-style';

const codePoints = (text: string): number[] => [...text].map(char => char.codePointAt(0) ?? 0);

describe('applyFontStyle', () => {
  it('returns the text unchanged for normal', () => {
    expect(applyFontStyle('Sat 22:41', 'normal')).toBe('Sat 22:41');
  });

  it.each([
    ['bold', 0x1d400, 0x1d433, 0x1d41a, 0x1d7ce, 0x1d7d7],
    ['sansSerif', 0x1d5a0, 0x1d5d3, 0x1d5ba, 0x1d7e2, 0x1d7eb],
    ['sansSerifBold', 0x1d5d4, 0x1d607, 0x1d5ee, 0x1d7ec, 0x1d7f5],
    ['monospace', 0x1d670, 0x1d6a3, 0x1d68a, 0x1d7f6, 0x1d7ff],
  ] as const)('maps the range ends for %s', (style, upperA, lowerZ, lowerA, digit0, digit9) => {
    expect(codePoints(applyFontStyle('Aza09', style))).toEqual([
      upperA,
      lowerZ,
      lowerA,
      digit0,
      digit9,
    ]);
  });

  it('keeps unmapped characters', () => {
    expect(applyFontStyle(': – ą.', 'monospace')).toBe(': – ą.');
  });

  it('keeps characters outside the BMP intact', () => {
    expect(applyFontStyle('🕐1', 'bold')).toBe('🕐' + String.fromCodePoint(0x1d7cf));
  });
});

describe('isFontStyle', () => {
  it('accepts all styles of the setting', () => {
    for (const style of ['normal', 'bold', 'sansSerif', 'sansSerifBold', 'monospace']) {
      expect(isFontStyle(style)).toBe(true);
    }
  });

  it('rejects other values', () => {
    expect(isFontStyle('italic')).toBe(false);
    expect(isFontStyle(undefined)).toBe(false);
  });
});
