// These types mirror contributes.configuration in package.json; keep both in sync.

export type FormatPreset = 'time' | 'datetime' | 'iso';

export type FontStyle = 'normal' | 'bold' | 'sansSerif' | 'sansSerifBold' | 'monospace';

export type ClockConfig = {
  /** A preset or a custom pattern. */
  format: string;
  /** Hex color or theme color id; empty means the theme default. */
  color: string;
  fontStyle: FontStyle;
};
