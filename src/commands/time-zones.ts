import * as vscode from 'vscode';
import { CONFIG_SECTION, ZONE_KEY } from '../config/read';
import { readZoneSetting } from '../config/zone-setting';
import type { ClockConfig } from '../config/types';
import {
  FORMAT_PRESETS,
  formatDateTime,
  formatUtcOffset,
  formatZoneTime,
  resolveLocale,
} from '../date-time/format';
import { clearFormatterCache } from '../date-time/formatter-cache';
import { offsetMinutesFromParts, zoneLabel, zonedParts } from '../date-time/time-zone';
import { TIME_ZONE_TERRITORIES } from '../date-time/time-zone-territories';
import { parseColor } from '../status-bar/color';
import { validateFormat } from './validate-format';

function zoneSetting(resource: vscode.Uri | undefined) {
  const section = vscode.workspace.getConfiguration(CONFIG_SECTION, resource);
  const { target, entries } = readZoneSetting(section);
  return {
    target,
    entries,
    update: (next: unknown[]) => section.update(ZONE_KEY, next, target),
  };
}

const SETTINGS_FILE_COMMANDS: Record<vscode.ConfigurationTarget, string> = {
  [vscode.ConfigurationTarget.Global]: 'workbench.action.openSettingsJson',
  [vscode.ConfigurationTarget.Workspace]: 'workbench.action.openWorkspaceSettingsFile',
  [vscode.ConfigurationTarget.WorkspaceFolder]: 'workbench.action.openFolderSettingsFile',
};

function previews(config: ClockConfig) {
  const now = new Date();
  const locale = resolveLocale(config.locale) ?? '';
  const items = ['UTC', ...Object.keys(TIME_ZONE_TERRITORIES)].map(label => {
    try {
      const time = formatZoneTime(now, { timeZone: label, locale, hourCycle: config.hourCycle });
      const offset = offsetMinutesFromParts(now, zonedParts(now, label));
      return { label, description: time + ' · ' + formatUtcOffset(offset) };
    } catch (error) {
      // Older ICU versions may lack a zone that is already in the manifest.
      if (!(error instanceof RangeError)) throw error;
      return { label, description: 'Time unavailable' };
    }
  });
  // Hundreds of preview formatters would otherwise live until the next settings change.
  clearFormatterCache();
  return items;
}

const STEPS = 6;

function step(index: number, zone?: string) {
  return `Add Time Zone${zone ? ' · ' + zone : ''} (${index}/${STEPS})`;
}

async function pickFormat(config: ClockConfig, timeZone: string) {
  const now = new Date();
  const preview = (format: string) => formatDateTime(now, { ...config, timeZone, format });
  const picked = await vscode.window.showQuickPick(
    [
      { label: 'Default', description: preview('time'), format: '' },
      ...FORMAT_PRESETS.map(format => ({ label: format, description: preview(format), format })),
      { label: '$(edit) Custom format…', description: 'Type a pattern', format: undefined },
    ],
    { title: step(4, timeZone), placeHolder: 'Format of the zone in the status bar' },
  );
  if (!picked || picked.format !== undefined) return picked?.format;
  return vscode.window.showInputBox({
    title: step(4, timeZone),
    prompt: 'Preset or pattern, for example HH:mm or ddd HH:mm',
    validateInput: input => validateFormat(input, preview),
  });
}

/** Asks for every option of a new zone. Escape at any step cancels the whole addition. */
async function askZone(config: ClockConfig) {
  const zone = await vscode.window.showQuickPick(previews(config), {
    title: step(1),
    placeHolder: 'Time zone',
    matchOnDescription: true,
  });
  if (!zone) return;
  const timeZone = zone.label;
  const place = await vscode.window.showQuickPick(
    [
      { label: 'Status bar and tooltip', showInStatusBar: true },
      { label: 'Tooltip only', showInStatusBar: false },
    ],
    { title: step(2, timeZone), placeHolder: 'Where to show the zone' },
  );
  if (!place) return;
  const label = await vscode.window.showInputBox({
    title: step(3, timeZone),
    prompt: 'Text before the time. Leave empty for the city name.',
    placeHolder: zoneLabel(timeZone),
  });
  if (label === undefined) return;
  const format = await pickFormat(config, timeZone);
  if (format === undefined) return;
  const color = await vscode.window.showInputBox({
    title: step(5, timeZone),
    prompt: 'Hex color, CSS color name or theme color ID. Leave empty for the color of the clock.',
    placeHolder: '#4fc1ff, orange or charts.blue',
    validateInput: input =>
      input.trim() === '' || parseColor(input).kind !== 'default'
        ? undefined
        : 'Use a hex color, a CSS color name or a theme color ID.',
  });
  if (color === undefined) return;
  const week = await vscode.window.showQuickPick(
    [
      { label: 'Default', description: 'First day of the zone territory', weekStart: 'default' },
      { label: 'Monday', weekStart: 'mon' },
    ],
    { title: step(6, timeZone), placeHolder: 'First day of the week in the tooltip calendar' },
  );
  if (!week) return;
  return {
    timeZone,
    label: label.trim(),
    format: format.trim(),
    color: color.trim(),
    weekStart: week.weekStart,
    showInStatusBar: place.showInStatusBar,
  };
}

export async function addTimeZone(config: ClockConfig, resource?: vscode.Uri) {
  const { target, entries, update } = zoneSetting(resource);
  if (!entries) return;
  const entry = await askZone(config);
  if (!entry) return;
  // Every option is written, also with its default value, so that the entry shows what can be
  // edited. Empty strings and "default" keep following the defaults of the extension.
  await update([...entries, entry]);
  // Versions without revealSetting ignore the argument and only open the file.
  await vscode.commands.executeCommand(SETTINGS_FILE_COMMANDS[target], {
    revealSetting: { key: CONFIG_SECTION + '.' + ZONE_KEY, edit: true },
  });
}

export async function removeTimeZone(resource?: vscode.Uri) {
  const { entries, update } = zoneSetting(resource);
  if (!entries?.length) return;
  const items = entries.map((entry, index) => {
    const object = typeof entry === 'object' && entry !== null ? entry : undefined;
    const label = object && 'timeZone' in object ? String(object.timeZone) : String(entry);
    const description = [
      object && 'label' in object ? String(object.label) : '',
      object && 'showInStatusBar' in object && object.showInStatusBar === false
        ? 'tooltip only'
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return { label, description, index };
  });
  const pick = await vscode.window.showQuickPick(items, {
    title: 'Remove Time Zone',
    matchOnDescription: true,
  });
  if (pick) await update(entries.filter((_, index) => index !== pick.index));
}
