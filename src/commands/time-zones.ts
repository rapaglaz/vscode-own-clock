import * as vscode from 'vscode';
import { asZoneArray } from '../config/normalize';
import { resolveCopyFormat } from './formats';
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
import {
  effectiveTimeZone,
  resolveTimeZone,
  offsetMinutesFromParts,
  zoneLabel,
  zonedParts,
} from '../date-time/time-zone';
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

// Only an explicit main zone is used. The system zone can change, for example while travelling,
// and then an entry for it appears again.
function usedZones(config: ClockConfig, entries: unknown[]) {
  return new Set([
    resolveTimeZone(config.timeZone),
    ...asZoneArray(entries).map(zone => resolveTimeZone(zone.timeZone)),
  ]);
}

function previews(config: ClockConfig, entries: unknown[]) {
  const used = usedZones(config, entries);
  const systemZone = resolveTimeZone(config.timeZone) ? undefined : effectiveTimeZone();
  const now = new Date();
  const locale = resolveLocale(config.locale) ?? '';
  const items = ['UTC', ...Object.keys(TIME_ZONE_TERRITORIES)].flatMap(label => {
    const id = resolveTimeZone(label);
    if (used.has(id)) return [];
    try {
      const time = formatZoneTime(now, { timeZone: label, locale, hourCycle: config.hourCycle });
      const offset = offsetMinutesFromParts(now, zonedParts(now, label));
      const hint = id === systemZone ? ' · system zone, hidden while the clock uses it' : '';
      return [{ label, description: time + ' · ' + formatUtcOffset(offset) + hint }];
    } catch (error) {
      // Older ICU versions may lack a zone that is already in the manifest. Such a zone would be
      // saved, but never shown, so it is not offered.
      if (!(error instanceof RangeError)) throw error;
      return [];
    }
  });
  // Hundreds of preview formatters would otherwise live until the next settings change.
  clearFormatterCache();
  return items;
}

const STEPS = 8;

function step(index: number, zone?: string) {
  return `Add Time Zone${zone ? ' · ' + zone : ''} (${index}/${STEPS})`;
}

async function pickFormat(config: ClockConfig, timeZone: string, copy = false) {
  const title = step(copy ? 5 : 4, timeZone);
  const fallback = copy ? resolveCopyFormat(config.format, config.copyFormat) : 'time';
  const now = new Date();
  const preview = (format: string) => formatDateTime(now, { ...config, timeZone, format });
  const picked = await vscode.window.showQuickPick(
    [
      { label: 'Default', description: preview(fallback), format: '' },
      ...FORMAT_PRESETS.map(format => ({ label: format, description: preview(format), format })),
      { label: '$(edit) Custom format…', description: 'Type a pattern', format: undefined },
    ],
    {
      title,
      placeHolder: copy ? 'Copy format for this zone' : 'Format of the zone in the status bar',
    },
  );
  if (!picked || picked.format !== undefined) return picked?.format;
  return vscode.window.showInputBox({
    title,
    prompt: 'Preset or pattern, for example HH:mm or ddd HH:mm',
    validateInput: input => validateFormat(input, preview),
  });
}

function askColor(timeZone: string, light = false) {
  return vscode.window.showInputBox({
    title: step(light ? 7 : 6, timeZone),
    prompt: `Color in ${light ? 'light' : 'dark'} themes: hex color, CSS color name or theme color ID. Leave empty for the color of the clock.`,
    placeHolder: light ? '#115e59, teal or charts.blue' : '#4fc1ff, orange or charts.blue',
    validateInput: input =>
      input.trim() === '' || parseColor(input).kind !== 'default'
        ? undefined
        : 'Use a hex color, a CSS color name or a theme color ID.',
  });
}

/** Asks for every option of a new zone. Escape at any step cancels the whole addition. */
async function askZone(config: ClockConfig, entries: unknown[]) {
  const zone = await vscode.window.showQuickPick(previews(config, entries), {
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
  const copyFormat = await pickFormat(config, timeZone, true);
  if (copyFormat === undefined) return;
  const color = await askColor(timeZone);
  if (color === undefined) return;
  const colorLight = await askColor(timeZone, true);
  if (colorLight === undefined) return;
  const week = await vscode.window.showQuickPick(
    [
      { label: 'Default', description: 'First day of the zone territory', weekStart: 'default' },
      { label: 'Monday', weekStart: 'mon' },
    ],
    { title: step(8, timeZone), placeHolder: 'First day of the week in the tooltip calendar' },
  );
  if (!week) return;
  return {
    timeZone,
    label: label.trim(),
    format: format.trim(),
    copyFormat: copyFormat.trim(),
    color: color.trim(),
    colorLight: colorLight.trim(),
    weekStart: week.weekStart,
    showInStatusBar: place.showInStatusBar,
  };
}

/** Settings of the zone list, or undefined after a warning when the value is not a list. */
function editableZoneSetting(resource: vscode.Uri | undefined) {
  const setting = zoneSetting(resource);
  if (setting.entries) return { ...setting, entries: setting.entries };
  void vscode.window.showWarningMessage(
    'Own Clock: ownClock.timeZones is not a list. Fix it in settings.json.',
  );
  return undefined;
}

/** Reads the config through a getter, because settings can change while the questions are open. */
export async function addTimeZone(currentConfig: () => ClockConfig, resource?: vscode.Uri) {
  const initial = editableZoneSetting(resource);
  if (!initial) return;
  const entry = await askZone(currentConfig(), initial.entries);
  if (!entry) return;
  // Read again, because the setting can change while the questions are open.
  const setting = editableZoneSetting(resource);
  if (!setting) return;
  if (usedZones(currentConfig(), setting.entries).has(resolveTimeZone(entry.timeZone))) {
    void vscode.window.showInformationMessage('Own Clock: this time zone is already in use.');
    return;
  }
  // Every option is written, also with its default value, so that the entry shows what can be
  // edited. Empty strings and "default" keep following the defaults of the extension.
  await setting.update([...setting.entries, entry]);
  // Without edit, because edit mode inserts a line break into the list and leaves the file dirty.
  // Versions without revealSetting ignore the argument and only open the file.
  await vscode.commands.executeCommand(SETTINGS_FILE_COMMANDS[setting.target], {
    revealSetting: { key: CONFIG_SECTION + '.' + ZONE_KEY, edit: false },
  });
}

export async function removeTimeZone(resource?: vscode.Uri) {
  const entries = editableZoneSetting(resource)?.entries;
  if (!entries) return;
  if (!entries.length) {
    void vscode.window.showInformationMessage('Own Clock: no time zones to remove.');
    return;
  }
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
  if (!pick) return;
  // The setting can change while the pick is open, so the entry is found again by its content.
  // The picked position wins for duplicates when it still holds the same entry.
  const setting = editableZoneSetting(resource);
  if (!setting) return;
  const picked = JSON.stringify(entries[pick.index]);
  const same = (entry: unknown) => JSON.stringify(entry) === picked;
  const index = same(setting.entries[pick.index]) ? pick.index : setting.entries.findIndex(same);
  if (index === -1) return;
  await setting.update(setting.entries.filter((_, other) => other !== index));
}
