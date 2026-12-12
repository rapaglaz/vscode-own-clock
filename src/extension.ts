import * as vscode from 'vscode';
import { parseColor } from './color';
import { applyFontStyle, isFontStyle } from './font-style';
import { currentTimeZone, formatDateTime, formatLongDate, isoWeek, showsSeconds } from './format';
import { msUntilNextTick } from './schedule';
import type { ClockConfig } from './types';

const SECTION = 'ownClock';
const COPY_COMMAND = 'ownClock.copy';
// A higher priority shows the item more to the left; 100 keeps the clock near the right edge.
const PRIORITY = 100;
const COPY_MESSAGE_MS = 2_000;

export function activate(context: vscode.ExtensionContext): void {
  const item = vscode.window.createStatusBarItem(
    'ownClock.clock',
    vscode.StatusBarAlignment.Right,
    PRIORITY,
  );
  item.name = 'Own Clock';
  item.command = COPY_COMMAND;

  let config = readConfig();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const render = (): void => {
    const now = new Date();
    const plain = formatDateTime(now, config);
    item.text = applyFontStyle(plain, config.fontStyle);
    // Screen readers cannot read the math characters, so they get the plain text.
    item.accessibilityInformation = { label: plain };
    item.tooltip = buildTooltip(now, config.locale);
  };

  // A chain of timeouts instead of setInterval: every tick aligns again to the boundary,
  // so that the clock does not drift and changes exactly at the full second or minute.
  const scheduleNext = (): void => {
    const unit = showsSeconds(config.format) ? 'second' : 'minute';
    timer = setTimeout(
      () => {
        render();
        scheduleNext();
      },
      msUntilNextTick(Date.now(), unit),
    );
  };

  const restart = (): void => {
    clearTimeout(timer);
    render();
    scheduleNext();
  };

  const applyConfig = (): void => {
    config = readConfig();
    item.color = toStatusBarColor(config.color);
    restart();
  };

  context.subscriptions.push(
    item,
    { dispose: () => clearTimeout(timer) },
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration(SECTION)) {
        applyConfig();
      }
    }),
    // Timers can stay behind after sleep of the computer; the window focus corrects the clock.
    vscode.window.onDidChangeWindowState(state => {
      if (state.focused) {
        restart();
      }
    }),
    vscode.commands.registerCommand(COPY_COMMAND, async () => {
      const text = formatDateTime(new Date(), config);
      await vscode.env.clipboard.writeText(text);
      vscode.window.setStatusBarMessage(`Copied: ${text}`, COPY_MESSAGE_MS);
    }),
  );

  applyConfig();
  item.show();
}

function readConfig(): ClockConfig {
  const section = vscode.workspace.getConfiguration(SECTION);
  const fontStyle = section.get<string>('fontStyle');
  return {
    format: section.get<string>('format', 'time'),
    color: section.get<string>('color', ''),
    fontStyle: isFontStyle(fontStyle) ? fontStyle : 'normal',
    locale: section.get<string>('locale', ''),
  };
}

function toStatusBarColor(value: string): string | vscode.ThemeColor | undefined {
  const color = parseColor(value);
  switch (color.kind) {
    case 'hex':
      return color.value;
    case 'theme':
      return new vscode.ThemeColor(color.id);
    case 'default':
      return undefined;
  }
}

function buildTooltip(date: Date, locale: string): vscode.MarkdownString {
  const tooltip = new vscode.MarkdownString();
  // appendText escapes Markdown, because names of the locale are not under our control.
  tooltip.appendMarkdown('**');
  tooltip.appendText(formatLongDate(date, locale));
  tooltip.appendMarkdown('**\n\n');
  tooltip.appendText(`Week ${isoWeek(date)} (ISO 8601) · ${currentTimeZone()}`);
  tooltip.appendMarkdown('\n\n_Click to copy_');
  return tooltip;
}
