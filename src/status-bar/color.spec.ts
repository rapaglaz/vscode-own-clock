import { describe, expect, it } from 'vitest';
import { normalizeConfig } from '../config/normalize';
import { parseColor, themedConfig, toCssColor } from './color';
import { CSS_NAMED_COLORS } from './css-named-colors';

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

  it('accepts theme color ids with dots, digits and hyphens', () => {
    expect(parseColor('statusBar.foreground')).toEqual({
      kind: 'theme',
      id: 'statusBar.foreground',
    });
    expect(parseColor(' theme-2.color ')).toEqual({ kind: 'theme', id: 'theme-2.color' });
  });

  it.each(['bad"id', 'color;', 'theme)', '<tag>', '1color', 'a_b'])(
    'rejects malformed theme color id %s',
    value => {
      expect(parseColor(value)).toEqual({ kind: 'default' });
      expect(toCssColor(value)).toBeUndefined();
    },
  );

  it('rejects values with whitespace inside', () => {
    expect(parseColor('status bar')).toEqual({ kind: 'default' });
  });

  it('turns a CSS color name into its hex color, in any letter case', () => {
    expect(parseColor('red')).toEqual({ kind: 'hex', value: '#ff0000' });
    expect(parseColor(' RebeccaPurple ')).toEqual({ kind: 'hex', value: '#663399' });
    expect(parseColor('grey')).toEqual({ kind: 'hex', value: '#808080' });
  });

  it('keeps theme color ids without a dot that are no CSS color names', () => {
    expect(parseColor('foreground')).toEqual({ kind: 'theme', id: 'foreground' });
    expect(parseColor('errorForeground')).toEqual({ kind: 'theme', id: 'errorForeground' });
    expect(parseColor('constructor')).toEqual({ kind: 'theme', id: 'constructor' });
  });
});

describe('themedConfig', () => {
  const FIELDS = [
    'color',
    'statusBarTimeZoneSeparatorColor',
    'tooltipTodayColor',
    'tooltipHeaderColor',
  ] as const;

  it.each([
    ['a fixed color', '#c6fff5', '', ''],
    ['a CSS color name', 'orange', ' ', ''],
    ['a fixed color with a light color', '#c6fff5', '#115e59', '#115e59'],
    ['a palette color', 'ownClock.cyan', '', 'ownClock.cyan'],
    ['a palette color with a light color', 'ownClock.cyan', 'teal', 'teal'],
    ['only a light color', '', '#115e59', '#115e59'],
    ['no color', '', '', ''],
  ])('selects the color of a light theme for %s', (_, color, light, expected) => {
    const settings = Object.fromEntries(
      FIELDS.flatMap(field => [
        [field, color],
        [`${field}Light`, light],
      ]),
    );
    const config = normalizeConfig({
      ...settings,
      timeZones: [{ timeZone: 'UTC', color, colorLight: light }],
    });
    const original = structuredClone(config);
    const themed = themedConfig(config, true);
    for (const field of FIELDS) expect(themed[field], field).toBe(expected);
    expect(themed.timeZones[0]?.color).toBe(expected);
    expect(themedConfig(config, false)).toEqual(original);
    expect(config).toEqual(original);
  });

  it('uses the default for an invalid light color', () => {
    const config = normalizeConfig({ color: 'ownClock.cyan', colorLight: '#12' });
    expect(parseColor(themedConfig(config, true).color)).toEqual({ kind: 'default' });
  });
});

describe('CSS_NAMED_COLORS', () => {
  it('has the 148 named colors of CSS Color 4 as lowercase 6 digit hex colors', () => {
    expect(CSS_NAMED_COLORS.size).toBe(148);
    for (const [name, hex] of CSS_NAMED_COLORS) {
      expect(name).toMatch(/^[a-z]+$/);
      expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('toCssColor', () => {
  it('keeps a hex color', () => {
    expect(toCssColor('#9cdcfe')).toBe('#9cdcfe');
  });

  it('turns a theme color id into its CSS variable', () => {
    expect(toCssColor('editorWarning.foreground')).toBe('var(--vscode-editorWarning-foreground)');
    expect(toCssColor('charts.red')).toBe('var(--vscode-charts-red)');
  });

  it('returns undefined for an empty or invalid value', () => {
    expect(toCssColor('')).toBeUndefined();
    expect(toCssColor('#12')).toBeUndefined();
  });
});
