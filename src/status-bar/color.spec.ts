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
  const dark = {
    color: '#111111',
    statusBarTimeZoneSeparatorColor: '#222222',
    tooltipTodayColor: '#333333',
    tooltipHeaderColor: '#444444',
  };
  const light = {
    color: '#aaaaaa',
    statusBarTimeZoneSeparatorColor: '#bbbbbb',
    tooltipTodayColor: '#cccccc',
    tooltipHeaderColor: '#dddddd',
  };
  const lightSettings = Object.fromEntries(
    Object.entries(light).map(([key, value]) => [`${key}Light`, value]),
  );

  it('uses the matching set of colors and keeps the original config', () => {
    const config = normalizeConfig({
      ...dark,
      ...lightSettings,
      timeZones: [{ timeZone: 'UTC', color: '#555555', colorLight: '#eeeeee' }],
    });
    const original = structuredClone(config);
    const themed = themedConfig(config, true);
    expect(themed).toMatchObject({ ...light, timeZones: [{ color: '#eeeeee' }] });
    expect(themedConfig(config, false)).toMatchObject({
      ...dark,
      timeZones: [{ color: '#555555' }],
    });
    expect(config).toEqual(original);
  });

  it('never uses a color for dark themes in a light theme', () => {
    const config = normalizeConfig({ ...dark, timeZones: [{ timeZone: 'UTC', color: '#555555' }] });
    expect(themedConfig(config, true)).toMatchObject({
      color: '',
      statusBarTimeZoneSeparatorColor: '',
      tooltipTodayColor: '',
      tooltipHeaderColor: '',
      timeZones: [{ color: '' }],
    });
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
