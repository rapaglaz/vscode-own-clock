export type ParsedColor =
  { kind: 'default' } | { kind: 'hex'; value: string } | { kind: 'theme'; id: string };

// Same forms as CSS: #rgb, #rgba, #rrggbb and #rrggbbaa.
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/**
 * Splits the color setting into a hex color, a theme color id or the theme default.
 * An invalid hex value falls back to the default, so that a typo does not hide the clock.
 */
export function parseColor(value: string): ParsedColor {
  const trimmed = value.trim();
  if (trimmed === '' || /\s/.test(trimmed)) {
    return { kind: 'default' };
  }
  if (trimmed.startsWith('#')) {
    return HEX.test(trimmed) ? { kind: 'hex', value: trimmed } : { kind: 'default' };
  }
  return { kind: 'theme', id: trimmed };
}

/**
 * Converts the color setting into a CSS color for a `<span style>` in a Markdown hover.
 * VS Code keeps only `color:` with a hex value or `var(--vscode-…)` there, so a theme color id
 * becomes its CSS variable, for example "charts.red" gives "var(--vscode-charts-red)".
 * Returns undefined for an empty or invalid value.
 */
export function toCssColor(value: string): string | undefined {
  const color = parseColor(value);
  switch (color.kind) {
    case 'hex':
      return color.value;
    case 'theme':
      return `var(--vscode-${color.id.replaceAll('.', '-')})`;
    case 'default':
      return undefined;
  }
}
