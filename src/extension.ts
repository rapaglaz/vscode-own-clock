import * as vscode from 'vscode';
import { parseColor } from './color';
import { normalizeConfig, statusBarPriority } from './config';
import { formatAccessibleDateTime, formatDateTime, showsSeconds } from './format';
import { resolveIcon, withIcon } from './icon';
import { insertSections, parseFormatArgs, parseStoredFormat, resolveCopyFormat } from './insert';
import { msUntilNextTick, type TickUnit } from './schedule';
import { buildTooltipMarkdown, resolveTooltipZones } from './tooltip';
import type { Alignment, ClickAction, ClockConfig } from './types';
import {
  resolveStatusBarZones,
  statusBarText,
  zoneColor,
  zonePriority,
  zoneText,
  type ResolvedZone,
} from './zones';

const SECTION = 'ownClock';
const COPY_COMMAND = 'ownClock.copy';
const INSERT_COMMAND = 'ownClock.insert';
const TOGGLE_COMMAND = 'ownClock.toggle';

const CLICK_COMMANDS: Record<ClickAction, string | undefined> = {
  copy: COPY_COMMAND,
  insert: INSERT_COMMAND,
  none: undefined,
};

const COPY_MESSAGE_MS = 2_000;
const LAST_CUSTOM_FORMAT_KEY = 'ownClock.lastCustomFormat';
// Global state and not a setting, so that a toggle never writes to settings.json of the user.
const HIDDEN_KEY = 'ownClock.hidden';
// Context key for keybindings, for example a different key to show and to hide the clock.
const HIDDEN_CONTEXT = 'ownClock.hidden';

type ZoneItem = { zone: ResolvedZone; item: vscode.StatusBarItem; showsSeconds: boolean };

export function activate(context: vscode.ExtensionContext): void {
  let config = readConfig();
  let item = createItem(config);
  let zoneItems: ZoneItem[] = [];
  let tooltipZones: string[] = [];
  let clockShowsSeconds = false;
  let tickUnit: TickUnit = 'minute';
  let lastRenderedMinute: number;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hidden = context.globalState.get(HIDDEN_KEY) === true;

  const render = (force = false): void => {
    const now = new Date();
    const minute = Math.floor(now.getTime() / 60_000);
    const refreshMinute = force || minute !== lastRenderedMinute;
    if (refreshMinute || clockShowsSeconds) {
      item.text = withIcon(
        formatDateTime(now, config),
        resolveIcon(config.icon, config.customIcon),
        config.iconPosition,
      );
    }
    if (refreshMinute) {
      // The main clock's accessible label and all tooltips show time to minute precision.
      item.accessibilityInformation = { label: formatAccessibleDateTime(now, config) };
      item.tooltip = buildTooltip(now, config, tooltipZones);
    }
    for (const zoneItem of zoneItems) {
      const { zone, item } = zoneItem;
      if (refreshMinute || zoneItem.showsSeconds) {
        const text = zoneText(now, config, zone);
        item.text = statusBarText(config.statusBarTimeZoneSeparator, text);
        item.accessibilityInformation = { label: text };
      }
      if (refreshMinute) {
        item.tooltip = buildTooltip(now, config, tooltipZones, zone);
      }
    }
    lastRenderedMinute = minute;
  };

  // A chain of timeouts instead of setInterval: every tick aligns again to the boundary,
  // so that the clock does not drift and changes exactly at the full second or minute.
  const scheduleNext = (): void => {
    timer = setTimeout(
      () => {
        render();
        scheduleNext();
      },
      msUntilNextTick(Date.now(), tickUnit),
    );
  };

  // A hidden clock has no timer, so that it costs nothing while nobody sees it.
  const restart = (): void => {
    clearTimeout(timer);
    if (hidden) {
      item.hide();
      zoneItems.forEach(({ item }) => item.hide());
      return;
    }
    render(true);
    scheduleNext();
    item.show();
    zoneItems.forEach(({ item }) => item.show());
  };

  const applyConfig = (): void => {
    config = readConfig();
    tooltipZones = resolveTooltipZones(config);
    // Alignment and priority of a status bar item are read-only, so a change needs a new item.
    if (
      item.alignment !== toStatusBarAlignment(config.alignment) ||
      item.priority !== statusBarPriority(config.alignment, config.priority)
    ) {
      item.dispose();
      item = createItem(config);
    }
    const zones = resolveStatusBarZones(config.statusBarTimeZones);
    item.color = toStatusBarColor(config.color);
    // The command of an item is writable, so a change of the click action needs no new item.
    item.command = CLICK_COMMANDS[config.clickAction];
    // Zones are always created again: their number, order, priority and colors can all change,
    // and settings change seldom, so a diff of the old and new items is not worth it.
    zoneItems.forEach(({ item }) => item.dispose());
    zoneItems = zones.map((zone, index) => ({
      zone,
      item: createZoneItem(config, zone, index),
      showsSeconds: showsSeconds(zone.format),
    }));
    clockShowsSeconds = showsSeconds(config.format);
    tickUnit =
      clockShowsSeconds || zoneItems.some(zoneItem => zoneItem.showsSeconds) ? 'second' : 'minute';
    restart();
  };

  context.subscriptions.push(
    // A closure, because the items can be replaced after a change of the settings.
    {
      dispose: () => {
        clearTimeout(timer);
        item.dispose();
        zoneItems.forEach(({ item }) => item.dispose());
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
    vscode.commands.registerCommand(COPY_COMMAND, async (args?: unknown) => {
      const format = parseFormatArgs(args) ?? resolveCopyFormat(config.format, config.copyFormat);
      const text = formatDateTime(new Date(), { ...config, format });
      await vscode.env.clipboard.writeText(text);
      vscode.window.setStatusBarMessage(`Copied: ${text}`, COPY_MESSAGE_MS);
    }),
    vscode.commands.registerCommand(INSERT_COMMAND, (args?: unknown) =>
      insertDateTime(config, context.globalState, args),
    ),
    vscode.commands.registerCommand(TOGGLE_COMMAND, async () => {
      hidden = !hidden;
      restart();
      await Promise.all([
        context.globalState.update(HIDDEN_KEY, hidden),
        vscode.commands.executeCommand('setContext', HIDDEN_CONTEXT, hidden),
      ]);
    }),
  );

  void vscode.commands.executeCommand('setContext', HIDDEN_CONTEXT, hidden);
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

/** Each zone gets the native gap between status bar items. */
function createZoneItem(
  config: ClockConfig,
  zone: ResolvedZone,
  index: number,
): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem(
    toStatusBarAlignment(config.alignment),
    zonePriority(statusBarPriority(config.alignment, config.priority), index),
  );
  item.name = `Own Clock: ${zone.label}`;
  item.color = toStatusBarColor(zoneColor(zone, config.color));
  item.command = CLICK_COMMANDS[config.clickAction];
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
    statusBarTimeZones: section.get('statusBarTimeZones'),
    statusBarTimeZoneSeparator: section.get('statusBarTimeZoneSeparator'),
    tooltipCalendar: section.get('tooltipCalendar'),
    weekStart: section.get('weekStart'),
    tooltipTodayColor: section.get('tooltipTodayColor'),
    tooltipHeaderColor: section.get('tooltipHeaderColor'),
    hourCycle: section.get('hourCycle'),
    icon: section.get('icon'),
    customIcon: section.get('customIcon'),
    iconPosition: section.get('iconPosition'),
    alignment: section.get('alignment'),
    clickAction: section.get('clickAction'),
    copyFormat: section.get('copyFormat'),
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
  const format = parseFormatArgs(args) ?? (await pickInsertFormat(config, state));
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

function buildTooltip(
  date: Date,
  config: ClockConfig,
  tooltipZones: readonly string[],
  zone?: ResolvedZone,
): vscode.MarkdownString {
  // The second argument enables theme icons like $(globe) in the table of time zones.
  const tooltip = new vscode.MarkdownString(
    buildTooltipMarkdown(date, config, tooltipZones, zone),
    true,
  );
  // Needed for the colored span of today. The Markdown comes from our own code, and names from
  // Intl are escaped, so no foreign HTML gets in.
  tooltip.supportHtml = true;
  return tooltip;
}
