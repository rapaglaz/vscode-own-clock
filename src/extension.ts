import * as vscode from 'vscode';
import { copyDateTime } from './commands/copy';
import { insertDateTime } from './commands/insert';
import { CONFIG_KEYS, CONFIG_SECTION, readConfig } from './config/read';
import type { ClickAction, ClockConfig } from './config/types';
import { clearFormatterCache } from './date-time/formatter-cache';
import { createClock } from './status-bar/clock';

const COPY_COMMAND = 'ownClock.copy';
const INSERT_COMMAND = 'ownClock.insert';
const TOGGLE_COMMAND = 'ownClock.toggle';

const FORMATTER_SETTINGS: readonly (keyof ClockConfig)[] = [
  'locale',
  'timeZone',
  'extraTimeZones',
  'statusBarTimeZones',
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
  let config = readConfig();
  let hidden = context.globalState.get(HIDDEN_KEY) === true;
  const clock = createClock(config, hidden);

  const applyConfig = (zonesChanged: boolean): void => {
    clock.applyConfig(config, CLICK_COMMANDS[config.clickAction], zonesChanged);
  };

  context.subscriptions.push(
    clock,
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
      config = readConfig();
      if (changed.every(key => key === 'copyFormat' || key === 'insertFormats')) {
        return;
      }
      if (FORMATTER_SETTINGS.some(key => changed.includes(key))) {
        clearFormatterCache();
      }
      applyConfig(changed.includes('statusBarTimeZones'));
    }),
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
