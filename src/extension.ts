import * as vscode from 'vscode';
import { parseColor } from './color';
import { normalizeConfig, statusBarPriority } from './config';
import { applyFontStyle } from './font-style';
import { currentTimeZone, formatDateTime, formatLongDate, isoWeek, showsSeconds } from './format';
import { msUntilNextTick } from './schedule';
import type { Alignment, ClockConfig } from './types';

const SECTION = 'ownClock';
const ITEM_ID = 'ownClock.clock';
const COPY_COMMAND = 'ownClock.copy';
const COPY_MESSAGE_MS = 2_000;

export function activate(context: vscode.ExtensionContext): void {
  let config = readConfig();
  let item = createItem(config);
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
    // Alignment and priority of a status bar item are read-only, so a change needs a new item.
    if (
      item.alignment !== toStatusBarAlignment(config.alignment) ||
      item.priority !== statusBarPriority(config.alignment, config.priority)
    ) {
      item.dispose();
      item = createItem(config);
    }
    item.color = toStatusBarColor(config.color);
    restart();
    item.show();
  };

  context.subscriptions.push(
    // A closure, because the item can be replaced after a change of alignment or priority.
    {
      dispose: () => {
        clearTimeout(timer);
        item.dispose();
      },
    },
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
}

function createItem(config: ClockConfig): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem(
    ITEM_ID,
    toStatusBarAlignment(config.alignment),
    statusBarPriority(config.alignment, config.priority),
  );
  item.name = 'Own Clock';
  item.command = COPY_COMMAND;
  return item;
}

function toStatusBarAlignment(alignment: Alignment): vscode.StatusBarAlignment {
  return alignment === 'left' ? vscode.StatusBarAlignment.Left : vscode.StatusBarAlignment.Right;
}

function readConfig(): ClockConfig {
  const section = vscode.workspace.getConfiguration(SECTION);
  return normalizeConfig({
    format: section.get('format'),
    color: section.get('color'),
    fontStyle: section.get('fontStyle'),
    locale: section.get('locale'),
    hourCycle: section.get('hourCycle'),
    alignment: section.get('alignment'),
    priority: section.get('priority'),
  });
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
