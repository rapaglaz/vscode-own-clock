import * as vscode from 'vscode';
import { addTimeZone, removeTimeZone } from './commands/time-zones';
import { COPY_COMMAND } from './commands/ids';
import { copyDateTime } from './commands/copy';
import { convertTimestamp } from './commands/convert';
import { insertDateTime } from './commands/insert';
import { CONFIG_KEYS, CONFIG_SECTION, readConfig, ZONE_KEY } from './config/read';
import type { ClickAction, ClockConfig } from './config/types';
import { clearFormatterCache } from './date-time/formatter-cache';
import { createClock } from './status-bar/clock';
import { themedConfig } from './status-bar/color';

const INSERT_COMMAND = 'ownClock.insert';
const TOGGLE_COMMAND = 'ownClock.toggle';

const FORMATTER_SETTINGS: readonly (keyof ClockConfig)[] = [
  'locale',
  'timeZone',
  'hourCycle',
  'format',
];

const CLICK_COMMANDS: Record<ClickAction, string | undefined> = {
  copy: COPY_COMMAND,
  insert: INSERT_COMMAND,
  none: undefined,
};

// Global state and not a setting, so that a toggle never writes to settings.json of the user.
const HIDDEN_KEY = 'ownClock.hidden';
// Context key for keybindings, for example a different key to show and to hide the clock.
const HIDDEN_CONTEXT = 'ownClock.hidden';

export function activate(context: vscode.ExtensionContext): void {
  const activeUri = () => vscode.window.activeTextEditor?.document?.uri;
  const folderOf = (uri: vscode.Uri | undefined) =>
    uri && vscode.workspace.getWorkspaceFolder(uri)?.uri;
  let folder = folderOf(activeUri());
  let config = readConfig(folder);
  let hidden = context.globalState.get(HIDDEN_KEY) === true;
  const clock = createClock(config, hidden);

  const applyConfig = (zonesChanged: boolean): void => {
    clock.applyConfig(
      themedConfig(config, isLightTheme()),
      CLICK_COMMANDS[config.clickAction],
      zonesChanged,
    );
  };

  context.subscriptions.push(
    clock,
    vscode.window.onDidChangeActiveTextEditor(() => {
      // A tab switch first reports no editor and then the new one. The last folder stays until then,
      // because other settings in between would make the time zones flicker.
      const uri = activeUri();
      if (!uri) return;
      const next = folderOf(uri);
      if (next?.toString() === folder?.toString()) return;
      folder = next;
      const previous = JSON.stringify(config);
      config = readConfig(folder);
      // New items for the same settings would make the time zones flicker as well.
      if (JSON.stringify(config) === previous) return;
      clearFormatterCache();
      applyConfig(true);
    }),
    vscode.commands.registerCommand('ownClock.addTimeZone', () =>
      addTimeZone(() => config, folder),
    ),
    vscode.commands.registerCommand('ownClock.removeTimeZone', () => removeTimeZone(folder)),
    { dispose: clearFormatterCache },
    vscode.workspace.onDidChangeConfiguration(event => {
      if (!event.affectsConfiguration(CONFIG_SECTION)) {
        return;
      }
      // VS Code handles insertInContextMenu directly. Only inspect settings read by the extension.
      const changed = CONFIG_KEYS.filter(key =>
        event.affectsConfiguration(`${CONFIG_SECTION}.${key}`),
      );
      if (changed.length === 0) {
        return;
      }
      config = readConfig(folder);
      if (changed.every(key => key === 'copyFormat' || key === 'insertFormats')) {
        return;
      }
      const zonesChanged = changed.includes(ZONE_KEY);
      if (zonesChanged || FORMATTER_SETTINGS.some(key => changed.includes(key))) {
        clearFormatterCache();
      }
      applyConfig(zonesChanged);
    }),
    // The clock keeps the resolved zones with their colors, so they need a rebuild as well.
    vscode.window.onDidChangeActiveColorTheme(() => applyConfig(true)),
    // The schedule catches up within seconds after sleep; the window focus corrects it at once.
    vscode.window.onDidChangeWindowState(state => {
      if (state.focused) {
        clock.restart();
      }
    }),
    vscode.commands.registerCommand(COPY_COMMAND, (args?: unknown) => copyDateTime(config, args)),
    vscode.commands.registerCommand(INSERT_COMMAND, (args?: unknown) =>
      insertDateTime(config, context.globalState, args),
    ),
    vscode.commands.registerCommand('ownClock.convertTimestamp', () =>
      convertTimestamp(() => config),
    ),
    vscode.commands.registerCommand(TOGGLE_COMMAND, async () => {
      hidden = !hidden;
      clock.setHidden(hidden);
      await Promise.all([
        context.globalState.update(HIDDEN_KEY, hidden),
        vscode.commands.executeCommand('setContext', HIDDEN_CONTEXT, hidden),
      ]);
    }),
  );

  void vscode.commands.executeCommand('setContext', HIDDEN_CONTEXT, hidden);
  applyConfig(true);
}

function isLightTheme(): boolean {
  const { kind } = vscode.window.activeColorTheme;
  return kind === vscode.ColorThemeKind.Light || kind === vscode.ColorThemeKind.HighContrastLight;
}
