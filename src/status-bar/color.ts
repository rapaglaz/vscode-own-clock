import type { ClockConfig } from '../config/types';
import { CSS_NAMED_COLORS } from './css-named-colors';

type ParsedColor =
  { kind: 'default' } | { kind: 'hex'; value: string } | { kind: 'theme'; id: string };

/**
 * Theme colors of the extension, so that VS Code picks the dark or the light variant. The values
 * are in colors of manifest/contributes.json; keep the ids in sync with it and with the examples
 * in manifest/settings.json.
 */
export const PALETTE: readonly string[] = [
  'ownClock.red',
  'ownClock.orange',
  'ownClock.yellow',
  'ownClock.green',
  'ownClock.cyan',
  'ownClock.blue',
  'ownClock.purple',
  'ownClock.pink',
];

/** Neutral dimmed text color, the default of the separators. */
export const DIMMED_COLOR = 'ownClock.dimmed';

// Same forms as CSS: #rgb, #rgba, #rrggbb and #rrggbbaa.
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
// Match manifest/settings.json before interpolating an id into a tooltip's style attribute.
const THEME_COLOR_ID = /^[A-Za-z][A-Za-z0-9.-]*$/;

/**
 * Splits the color setting into a hex color, a theme color id or the theme default. A CSS color
 * name becomes its hex color. Invalid values fall back to the default.
 */
export function parseColor(value: string): ParsedColor {
  const trimmed = value.trim();
  if (HEX.test(trimmed)) {
    return { kind: 'hex', value: trimmed };
  }
  // As a theme color id, "red" gives no color at all, and hover tooltips accept only hex colors.
  // No theme color id of VS Code is a CSS color name.
  const named = CSS_NAMED_COLORS.get(trimmed.toLowerCase());
  if (named !== undefined) {
    return { kind: 'hex', value: named };
  }
  if (THEME_COLOR_ID.test(trimmed)) {
    return { kind: 'theme', id: trimmed };
  }
  return { kind: 'default' };
}

/**
 * Puts the colors for light themes in place of the colors for dark themes, so that the clock and
 * the tooltip need to know only one set.
 */
export function themedConfig(config: ClockConfig, isLightTheme: boolean): ClockConfig {
  if (!isLightTheme) {
    return config;
  }
  return {
    ...config,
    color: lightColor(config.color, config.colorLight),
    statusBarTimeZoneSeparatorColor: lightColor(
      config.statusBarTimeZoneSeparatorColor,
      config.statusBarTimeZoneSeparatorColorLight,
    ),
    tooltipTodayColor: lightColor(config.tooltipTodayColor, config.tooltipTodayColorLight),
    tooltipHeaderColor: lightColor(config.tooltipHeaderColor, config.tooltipHeaderColorLight),
    timeZones: config.timeZones.map(zone => ({
      ...zone,
      color: lightColor(zone.color, zone.colorLight),
    })),
  };
}

/**
 * Without a light color, only a theme color id stays, because it has its own light variant. A
 * fixed color chosen for a dark theme can be unreadable in a light one, so the default applies.
 */
function lightColor(color: string, light: string): string {
  if (light.trim() !== '') {
    return light;
  }
  return parseColor(color).kind === 'theme' ? color : '';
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
