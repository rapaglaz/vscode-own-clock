import * as vscode from 'vscode';
import type { ClockConfig } from '../config/types';
import { getFormatter } from '../date-time/formatter-cache';
import {
  configuredZoneName,
  effectiveTimeZone,
  resolveComparisonZones,
  resolveTimeZone,
  withZone,
  zoneLabel,
} from '../date-time/time-zone';
import { parseTimestamp, unquote } from '../date-time/timestamp';
import { copyText } from './clipboard';

const TITLE = 'Convert Timestamp';
// Longer than every accepted value. A large selection is neither parsed nor put into the input.
const MAX_SELECTION = 100;

/**
 * Fixed and with the offset, so that a copied row is unambiguous and compares well with logs. Not
 * the pattern `Z`, which rounds the offsets with seconds of the time before standard time, and not
 * the date parts of Intl, which need an era for the years before 1.
 */
function rowText(date: Date, timeZone: string) {
  const name = getFormatter('en-US', withZone({ timeZoneName: 'longOffset' }, timeZone))
    .formatToParts(date)
    .find(part => part.type === 'timeZoneName')?.value;
  // "GMT", "GMT+01:00" or "GMT+00:53:28".
  const offset = name?.slice(3) || '+00:00';
  const [hours = 0, minutes = 0, seconds = 0] = offset.slice(1).split(':').map(Number);
  const shift = (offset.startsWith('-') ? -1 : 1) * (hours * 3_600 + minutes * 60 + seconds);
  const local = new Date(date.getTime() + shift * 1_000).toISOString();
  return `${local.replace('T', ' ').replace(/\.\d+Z$/, '')} ${offset}`;
}

/** The main clock, the additional zones and UTC, each zone once. */
function rows(date: Date, config: ClockConfig) {
  const main = effectiveTimeZone(config.timeZone);
  const others = resolveComparisonZones(main, [
    ...config.timeZones.map(zone => zone.timeZone),
    'UTC',
  ]);
  // A configured name that Intl rejects falls back to another zone, so it must not label that zone.
  const mainName = configuredZoneName(
    resolveTimeZone(config.timeZone) === main ? config.timeZone : '',
    main,
  );
  const zones = [[main, mainName] as const, ...others];
  return zones.map(([timeZone, name]) => {
    const custom = config.timeZones
      .find(zone => resolveTimeZone(zone.timeZone) === timeZone)
      ?.label.trim();
    return {
      label: custom || zoneLabel(name),
      description: rowText(date, timeZone),
    };
  });
}

/** The selected text, or a typed value when nothing or something unknown is selected. */
async function askTimestamp() {
  const editor = vscode.window.activeTextEditor;
  const text = editor?.document.getText(editor.selection).trim() ?? '';
  const selected = text.length > MAX_SELECTION || text.includes('\n') ? '' : text;
  if ('date' in parseTimestamp(selected)) return selected;
  return inputTimestamp(selected);
}

function errorOf(value: string) {
  const result = parseTimestamp(value);
  return value.trim() && 'error' in result ? result.error : undefined;
}

// Not showInputBox, because it validates only after a change, and an unknown selection needs its
// message at once.
function inputTimestamp(value: string) {
  const input = vscode.window.createInputBox();
  input.title = TITLE;
  input.prompt = 'Unix seconds, milliseconds or ISO 8601 with an offset';
  input.value = value;
  input.validationMessage = errorOf(value);
  return new Promise<string | undefined>(resolve => {
    let accepted: string | undefined;
    input.onDidChangeValue(next => (input.validationMessage = errorOf(next)));
    input.onDidAccept(() => {
      if (errorOf(input.value)) return;
      accepted = input.value.trim() || undefined;
      input.hide();
    });
    input.onDidHide(() => {
      input.dispose();
      resolve(accepted);
    });
    input.show();
  });
}

export async function convertTimestamp(currentConfig: () => ClockConfig): Promise<void> {
  const value = await askTimestamp();
  if (value === undefined) return;
  const result = parseTimestamp(value);
  if (!('date' in result)) return;
  const picked = await vscode.window.showQuickPick(rows(result.date, currentConfig()), {
    title: `${TITLE} · ${unquote(value)}`,
    placeHolder: 'Select a time zone to copy',
    matchOnDescription: true,
  });
  if (picked) await copyText(picked.description);
}
