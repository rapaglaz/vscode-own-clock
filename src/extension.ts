import * as vscode from 'vscode';
import { parseColor } from './color';
import { normalizeConfig, statusBarPriority } from './config';
import {
  effectiveTimeZone,
  formatAccessibleDateTime,
  formatDateTime,
  formatLongDate,
  formatOffsetDifference,
  formatZoneTime,
  isoWeek,
  resolveExtraZones,
  resolveTimeZone,
  showsSeconds,
  zoneLabel,
  zoneOffsetMinutes,
} from './format';
import { insertSections, parseInsertArgs, parseStoredFormat } from './insert';
import { msUntilNextTick } from './schedule';
import type { Alignment, ClickAction, ClockConfig } from './types';

const SECTION = 'ownClock';
const COPY_COMMAND = 'ownClock.copy';
const INSERT_COMMAND = 'ownClock.insert';

const CLICK_COMMANDS: Record<ClickAction, string | undefined> = {
  copy: COPY_COMMAND,
  insert: INSERT_COMMAND,
  none: undefined,
};

const CLICK_HINTS: Record<ClickAction, string | undefined> = {
  copy: 'Click to copy',
  insert: 'Click to insert',
  none: undefined,
};
const COPY_MESSAGE_MS = 2_000;
const LAST_CUSTOM_FORMAT_KEY = 'ownClock.lastCustomFormat';

export function activate(context: vscode.ExtensionContext): void {
  let config = readConfig();
  let item = createItem(config);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const render = (): void => {
    const now = new Date();
    item.text = formatDateTime(now, config);
    item.tooltip = buildTooltip(now, config);
    // Screen readers get a full sentence instead of the short text of the status bar.
    item.accessibilityInformation = { label: formatAccessibleDateTime(now, config) };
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
    // The command of an item is writable, so a change of the click action needs no new item.
    item.command = CLICK_COMMANDS[config.clickAction];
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
    vscode.commands.registerCommand(INSERT_COMMAND, (args?: unknown) =>
      insertDateTime(config, context.globalState, args),
    ),
  );

  applyConfig();
}

// No item id on purpose: VS Code (checked in 1.150) remembers every entry with an id and gives a
// re-created item with the same id the old alignment and priority, so changes would need a reload.
// Without an id, "Hide" in the status bar menu uses the extension id, which is also stable.
function createItem(config: ClockConfig): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem(
    toStatusBarAlignment(config.alignment),
    statusBarPriority(config.alignment, config.priority),
  );
  item.name = 'Own Clock';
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
    locale: section.get('locale'),
    timeZone: section.get('timeZone'),
    extraTimeZones: section.get('extraTimeZones'),
    hourCycle: section.get('hourCycle'),
    alignment: section.get('alignment'),
    clickAction: section.get('clickAction'),
    priority: section.get('priority'),
    insertFormats: section.get('insertFormats'),
  });
}

async function insertDateTime(
  config: ClockConfig,
  state: vscode.Memento,
  args: unknown,
): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (editor === undefined) {
    vscode.window.showWarningMessage('Own Clock: open a text editor to insert the date and time.');
    return;
  }
  const format = parseInsertArgs(args) ?? (await pickInsertFormat(config, state));
  if (format === undefined) {
    return;
  }
  // Formatted now and not when the QuickPick opened, so that a long open QuickPick never
  // inserts an old time. The preview can differ by one minute or second.
  const text = formatDateTime(new Date(), { ...config, format });
  await editor.edit(builder => {
    for (const selection of editor.selections) {
      builder.replace(selection, text);
    }
  });
}

type FormatItem = vscode.QuickPickItem & {
  /** Undefined for the separator and for the item which opens the input of a custom format. */
  format?: string;
  custom?: true;
};

async function pickInsertFormat(
  config: ClockConfig,
  state: vscode.Memento,
): Promise<string | undefined> {
  const now = new Date();
  // The format is in the second line, because previews have different lengths and a format
  // directly after the preview starts at a different position in every row.
  const toItem = (format: string): FormatItem => ({
    label: formatDateTime(now, { ...config, format }),
    detail: format,
    format,
  });
  const separator = (label: string): FormatItem => ({
    label,
    kind: vscode.QuickPickItemKind.Separator,
  });
  const sections = insertSections(config.format, config.insertFormats);
  const items: FormatItem[] = [
    separator('Clock'),
    toItem(sections.clock),
    ...(sections.formats.length > 0 ? [separator('Formats'), ...sections.formats.map(toItem)] : []),
    separator(''),
    {
      label: '$(edit) Custom format…',
      detail: 'Type a preset or a pattern',
      custom: true,
    },
  ];
  const picked = await vscode.window.showQuickPick(items, {
    title: 'Insert Date and Time',
    placeHolder: 'Select a format',
    matchOnDetail: true,
  });
  return picked?.custom === true ? promptCustomFormat(config, state) : picked?.format;
}

async function promptCustomFormat(
  config: ClockConfig,
  state: vscode.Memento,
): Promise<string | undefined> {
  const initial = parseStoredFormat(state.get(LAST_CUSTOM_FORMAT_KEY)) ?? config.format;
  const value = await vscode.window.showInputBox({
    title: 'Insert Date and Time',
    prompt: 'Preset or pattern, for example DD.MM.YYYY or [KW] W',
    value: initial,
    valueSelection: [0, initial.length],
    validateInput: input =>
      input.trim() === ''
        ? {
            message: 'Type a preset or a pattern.',
            severity: vscode.InputBoxValidationSeverity.Error,
          }
        : {
            message: `Preview: ${formatDateTime(new Date(), { ...config, format: input })}`,
            severity: vscode.InputBoxValidationSeverity.Info,
          },
  });
  const format = parseStoredFormat(value);
  if (format !== undefined) {
    await state.update(LAST_CUSTOM_FORMAT_KEY, format);
  }
  return format;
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

function buildTooltip(date: Date, config: ClockConfig): vscode.MarkdownString {
  const clockZone = effectiveTimeZone(config.timeZone);
  // undefined for an empty or invalid setting, so that the system time zone is used.
  const timeZone = resolveTimeZone(config.timeZone);
  const tooltip = new vscode.MarkdownString();
  // appendText escapes Markdown, because names of the locale are not under our control.
  tooltip.appendMarkdown('**');
  tooltip.appendText(formatLongDate(date, config.locale, config.timeZone));
  tooltip.appendMarkdown('**\n\n');
  tooltip.appendText(`Week ${isoWeek(date, timeZone)} (ISO 8601) · ${clockZone}`);
  const extraZones = resolveExtraZones(clockZone, config.extraTimeZones);
  if (extraZones.length > 0) {
    tooltip.appendMarkdown('\n\n');
    const clockOffset = zoneOffsetMinutes(date, timeZone);
    extraZones.forEach((zone, index) => {
      const time = formatZoneTime(date, { ...config, timeZone: zone });
      const difference = formatOffsetDifference(zoneOffsetMinutes(date, zone) - clockOffset);
      // Two spaces before the newline give a line break without a new paragraph.
      tooltip.appendMarkdown(index > 0 ? '  \n' : '');
      tooltip.appendText(`${zoneLabel(zone)}: ${time} (${difference})`);
    });
  }
  const hint = CLICK_HINTS[config.clickAction];
  if (hint !== undefined) {
    tooltip.appendMarkdown(`\n\n_${hint}_`);
  }
  return tooltip;
}
