import type { FontStyle } from './types';

type Offsets = { upper: number; lower: number; digit: number };

// First code point of A, a and 0 in "Mathematical Alphanumeric Symbols". These four styles have
// no gaps in the block (unlike italic, script or fraktur), so an offset is enough for each range.
const OFFSETS: Record<Exclude<FontStyle, 'normal'>, Offsets> = {
  bold: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
  sansSerif: { upper: 0x1d5a0, lower: 0x1d5ba, digit: 0x1d7e2 },
  sansSerifBold: { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec },
  monospace: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 },
};

const FONT_STYLES: readonly string[] = ['normal', ...Object.keys(OFFSETS)];

export function isFontStyle(value: unknown): value is FontStyle {
  return typeof value === 'string' && FONT_STYLES.includes(value);
}

/** Replaces ASCII letters and digits; all other characters stay unchanged. */
export function applyFontStyle(text: string, style: FontStyle): string {
  if (style === 'normal') {
    return text;
  }
  const offsets = OFFSETS[style];
  let result = '';
  // for...of iterates by code point, so characters outside the BMP stay intact.
  for (const char of text) {
    result += mapChar(char, offsets);
  }
  return result;
}

function mapChar(char: string, offsets: Offsets): string {
  const code = char.codePointAt(0) ?? 0;
  if (code >= 0x41 && code <= 0x5a) {
    return String.fromCodePoint(offsets.upper + code - 0x41);
  }
  if (code >= 0x61 && code <= 0x7a) {
    return String.fromCodePoint(offsets.lower + code - 0x61);
  }
  if (code >= 0x30 && code <= 0x39) {
    return String.fromCodePoint(offsets.digit + code - 0x30);
  }
  return char;
}
