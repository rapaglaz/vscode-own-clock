import type { FontStyle } from './types';

type Offsets = { upper: number; lower: number };

// First code point of A and a in "Mathematical Alphanumeric Symbols" (serif styles).
// Digits are not mapped: italic has no digits in Unicode, and replaced characters come from a
// fallback font, so digits from the real UI font look better and stay consistent in all styles.
const OFFSETS: Record<Exclude<FontStyle, 'normal'>, Offsets> = {
  bold: { upper: 0x1d400, lower: 0x1d41a },
  italic: { upper: 0x1d434, lower: 0x1d44e },
  boldItalic: { upper: 0x1d468, lower: 0x1d482 },
};

// Gaps in the block: these letters existed before in "Letterlike Symbols", so Unicode left
// their places in the math block empty.
const EXCEPTIONS: Partial<Record<Exclude<FontStyle, 'normal'>, Record<string, string>>> = {
  italic: { h: 'ℎ' },
};

const FONT_STYLES: readonly string[] = ['normal', ...Object.keys(OFFSETS)];

export function isFontStyle(value: unknown): value is FontStyle {
  return typeof value === 'string' && FONT_STYLES.includes(value);
}

/** Replaces the ASCII letters A-Z and a-z; all other characters stay unchanged. */
export function applyFontStyle(text: string, style: FontStyle): string {
  if (style === 'normal') {
    return text;
  }
  const offsets = OFFSETS[style];
  const exceptions = EXCEPTIONS[style] ?? {};
  let result = '';
  // for...of iterates by code point, so characters outside the BMP stay intact.
  for (const char of text) {
    result += exceptions[char] ?? mapLetter(char, offsets);
  }
  return result;
}

function mapLetter(char: string, offsets: Offsets): string {
  const code = char.codePointAt(0) ?? 0;
  if (code >= 0x41 && code <= 0x5a) {
    return String.fromCodePoint(offsets.upper + code - 0x41);
  }
  if (code >= 0x61 && code <= 0x7a) {
    return String.fromCodePoint(offsets.lower + code - 0x61);
  }
  return char;
}
