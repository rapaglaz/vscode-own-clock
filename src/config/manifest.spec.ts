import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import metadata from '../../package.json';
import contributes from '../../manifest/contributes.json';
import { properties } from '../../manifest/settings.json';
import { isHourCycle, isWeekStart } from '../date-time/format';
import { DIMMED_COLOR, PALETTE, parseColor } from '../status-bar/color';
import { DEFAULT_ICON, resolveIcon } from '../status-bar/icon';
import {
  isAlignment,
  isClickAction,
  isIconMode,
  isIconPosition,
  normalizeConfig,
} from './normalize';
import { CONFIG_SECTION, readConfig } from './read';
import { TIME_ZONE_TERRITORIES } from '../date-time/time-zone-territories';

const get = vi.hoisted(() => vi.fn());
vi.mock('vscode', () => ({
  workspace: { getConfiguration: () => ({ get }) },
}));

describe('settings manifest', () => {
  const zone = properties['ownClock.timeZones'].items.anyOf.find(
    item => item.properties,
  )?.properties;

  it('declares the same defaults and keys that the extension reads', () => {
    // VS Code reads the menu condition directly.
    const { 'ownClock.insertInContextMenu': menu, ...settings } = properties;
    expect(menu.default).toBe(false);
    const defaults = Object.fromEntries(
      Object.entries(settings).map(([key, setting]) => [
        key.slice(CONFIG_SECTION.length + 1),
        setting.default,
      ]),
    );
    expect(normalizeConfig({})).toStrictEqual(defaults);
    expect(readConfig()).toStrictEqual(defaults);
    expect(get.mock.calls.map(([key]) => CONFIG_SECTION + '.' + key).sort()).toEqual(
      Object.keys(settings).sort(),
    );
  });

  it.each([
    ['ownClock.alignment', isAlignment],
    ['ownClock.clickAction', isClickAction],
    ['ownClock.icon', isIconMode],
    ['ownClock.iconPosition', isIconPosition],
    ['ownClock.hourCycle', isHourCycle],
    ['ownClock.weekStart', isWeekStart],
  ] as const)('accepts all declared choices for %s', (key, accepts) => {
    for (const value of properties[key].enum) {
      expect(accepts(value), value).toBe(true);
    }
  });

  it('offers matching full entries and a tooltip-only entry with boolean visibility', () => {
    const setting = properties['ownClock.timeZones'];
    const object = setting.items.anyOf.find(item => item.properties);
    expect(object?.required).toContain('timeZone');
    const bodies = object?.defaultSnippets?.map(snippet => snippet.body) ?? [];
    const full = bodies.find(body => body.showInStatusBar !== false);
    const tooltipOnly = bodies.find(body => body.showInStatusBar === false);
    expect(full).toEqual({
      timeZone: expect.stringMatching(/^\$\{\d+:[^}]+\}$/),
      label: expect.any(String),
      showLabel: expect.stringMatching(/^\^\$\{\d+\|true,false\|\}$/),
      format: expect.any(String),
      copyFormat: expect.any(String),
      color: expect.any(String),
      colorLight: expect.any(String),
      weekStart: expect.stringMatching(/^\$\{\d+\|default,mon\|\}$/),
      showInStatusBar: expect.stringMatching(/^\^\$\{\d+\|true,false\|\}$/),
    });
    expect(tooltipOnly).toEqual({ timeZone: full?.timeZone, showInStatusBar: false });
    expect(setting.defaultSnippets.map(snippet => snippet.body)).toContainEqual([full]);
    for (const body of [...bodies, ...setting.defaultSnippets.flatMap(snippet => snippet.body)]) {
      expect(body.timeZone).toBeTruthy();
      expect(zone && Object.keys(zone)).toEqual(expect.arrayContaining(Object.keys(body)));
      const choices = /^\$\{\d+\|(.*)\|\}$/.exec(String(body.weekStart ?? ''))?.[1]?.split(',');
      for (const choice of choices ?? []) expect(zone?.weekStart.enum).toContain(choice);
    }
  });

  it('declares the label of additional clocks as visible by default', () => {
    expect(zone?.showLabel).toMatchObject({ type: 'boolean', default: true });
    expect(normalizeConfig({ timeZones: ['UTC'] }).timeZones[0]?.showLabel).toBe(
      zone?.showLabel.default,
    );
  });

  it('accepts the week start choices of additional clocks', () => {
    if (!zone) throw new Error('Missing time zone settings');
    const read = (weekStart: string) =>
      normalizeConfig({ timeZones: [{ timeZone: 'UTC', weekStart }] }).timeZones[0]?.weekStart;
    const expected = { '': 'default', default: 'default', mon: 'mon', monday: 'mon' };
    expect(Object.fromEntries(zone.weekStart.enum.map(value => [value, read(value)]))).toEqual(
      expected,
    );
  });

  it('declares and suggests every palette color with a variant for each theme type', () => {
    const { colors } = contributes;
    const palette = colors.slice(0, PALETTE.length);
    expect(palette.map(color => color.id)).toEqual(PALETTE);
    const hex = expect.stringMatching(/^#[0-9A-F]{6}$/);
    for (const { id, defaults } of palette) {
      expect(defaults, id).toEqual({
        dark: hex,
        light: hex,
        highContrast: defaults.dark,
        highContrastLight: defaults.light,
      });
    }
    for (const setting of [
      zone?.color,
      zone?.colorLight,
      properties['ownClock.color'],
      properties['ownClock.colorLight'],
      properties['ownClock.statusBarTimeZoneSeparatorColor'],
      properties['ownClock.statusBarTimeZoneSeparatorColorLight'],
      properties['ownClock.tooltipHeaderColor'],
      properties['ownClock.tooltipHeaderColorLight'],
      properties['ownClock.tooltipTodayColor'],
      properties['ownClock.tooltipTodayColorLight'],
    ]) {
      expect(setting?.examples).toEqual(PALETTE);
    }
  });

  it('declares cyan and red of the palette as the default of the tooltip header', () => {
    const header = contributes.colors.find(({ id }) => id === 'ownClock.tooltipHeader');
    expect(header?.defaults).toEqual({
      dark: 'ownClock.cyan',
      light: 'ownClock.red',
      highContrast: 'ownClock.cyan',
      highContrastLight: 'ownClock.red',
    });
  });

  it('declares a neutral dimmed color, without dimming in high contrast themes', () => {
    const dimmed = contributes.colors.find(({ id }) => id === DIMMED_COLOR);
    const translucent = expect.stringMatching(/^#[0-9A-F]{6}B3$/);
    expect(dimmed?.defaults).toEqual({
      dark: translucent,
      light: translucent,
      highContrast: 'statusBar.foreground',
      highContrastLight: 'statusBar.foreground',
    });
  });

  it('uses the same color syntax for the main clock, additional clocks and tooltips', () => {
    const { pattern } = properties['ownClock.color'];
    expect(zone?.color.pattern).toBe(pattern);
    expect(zone?.colorLight.pattern).toBe(pattern);
    expect(properties['ownClock.colorLight'].pattern).toBe(pattern);
    expect(properties['ownClock.tooltipHeaderColor'].pattern).toBe(pattern);
    expect(properties['ownClock.tooltipHeaderColorLight'].pattern).toBe(pattern);
    expect(properties['ownClock.statusBarTimeZoneSeparatorColor'].pattern).toBe(pattern);
    expect(properties['ownClock.statusBarTimeZoneSeparatorColorLight'].pattern).toBe(pattern);
    expect(properties['ownClock.tooltipTodayColor'].pattern).toBe(pattern);
    expect(properties['ownClock.tooltipTodayColorLight'].pattern).toBe(pattern);
    const schema = new RegExp(pattern);
    for (const value of [
      '',
      '#abc',
      ' #abc ',
      '#abcd',
      '#123456',
      '#12345678',
      'theme-2.color',
      '#12',
      'a b',
      'bad"id',
      '1color',
      'a_b',
    ]) {
      // Runtime trims surrounding whitespace before validating a color.
      expect(schema.test(value.trim()), value).toBe(
        value === '' || parseColor(value).kind !== 'default',
      );
    }
  });

  it('matches the custom icon syntax including wrappers and modifiers', () => {
    const schema = new RegExp(properties['ownClock.customIcon'].pattern);
    for (const value of [
      '',
      ' watch ',
      'sync~spin',
      '$(sync~spin)',
      '$(watch',
      'a b',
      'watch~2',
      '🕐',
    ]) {
      expect(schema.test(value), value).toBe(
        value === '' || resolveIcon('custom', value) !== DEFAULT_ICON,
      );
    }
  });
});

it('declares separate entry points for the desktop and web hosts', () => {
  expect(metadata).toMatchObject({
    main: './dist/extension.js',
    browser: './dist/extension-web.js',
  });
});

it('accepts the same wall clock ranges in the schema and at runtime', () => {
  const schema = properties['ownClock.workHours'];
  for (const value of [
    '',
    '00:00-23:59',
    '22:00-06:00',
    '09:00-17:00',
    '9:00-17:00',
    '24:00-12:00',
    '09:60-17:00',
    '09:00-09:00',
    ' 09:00-17:00',
  ]) {
    const valid = ['', '00:00-23:59', '22:00-06:00', '09:00-17:00'].includes(value);
    expect(new RegExp(schema.pattern).test(value), value).toBe(valid);
    expect(normalizeConfig({ workHours: value }).workHours).toBe(valid ? value : '');
  }
});

const run = promisify(execFile);

describe('generated extension manifest', () => {
  it(
    'fills every zone list from the territory table and drops development metadata',
    { timeout: 20_000 },
    async () => {
      // A separate Node process, as in the build: Vite does not transform the cache-busting import.
      const script =
        "const { createExtensionManifest } = await import('./scripts/extension-manifest.mjs');" +
        'process.stdout.write(JSON.stringify(await createExtensionManifest()));';
      const { stdout } = await run(process.execPath, ['--input-type=module', '-e', script]);
      const manifest = JSON.parse(stdout);
      const generated = manifest.contributes.configuration.properties;
      const zones = ['UTC', ...Object.keys(TIME_ZONE_TERRITORIES)];
      const [zoneName, zoneObject] = generated['ownClock.timeZones'].items.anyOf;
      expect(new Set(zones).size).toBe(zones.length);
      expect(generated['ownClock.timeZone'].enum).toEqual(['', ...zones]);
      expect(zoneName.enum).toEqual(zones);
      expect(zoneObject.properties.timeZone.enum).toEqual(zones);
      expect(manifest.contributes).toMatchObject(contributes);
      expect(manifest).not.toHaveProperty('scripts');
      expect(manifest).not.toHaveProperty('devDependencies');
      expect(manifest).not.toHaveProperty('packageManager');
      expect(manifest.version).toBe(metadata.version);
    },
  );
});
