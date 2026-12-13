import * as vscode from 'vscode';
import { statusBarPriority } from '../config/normalize';
import type { Alignment, ClockConfig } from '../config/types';
import {
  compileFormat,
  effectiveTimeZone,
  formatAccessibleDateTime,
  formatCompiled,
  resolveLocale,
  resolveTimeZone,
} from '../date-time/format';
import { parseColor } from './color';
import { resolveIcon, withIcon } from './icon';
import { msUntilNextTick, type TickUnit } from './schedule';
import { buildTooltipMarkdown, resolveTooltipZones } from './tooltip';
import {
  resolveStatusBarZones,
  statusBarText,
  zoneColor,
  zonePriority,
  zoneText,
  type ResolvedZone,
} from './zones';

type ZoneItem = { zone: ResolvedZone; item: vscode.StatusBarItem };

export function createClock(initialConfig: ClockConfig, initiallyHidden: boolean) {
  let config = initialConfig;
  let configuredZone: string | undefined;
  let icon = '';
  let item = createItem(config);
  let zoneItems: ZoneItem[] = [];
  let tooltipZones: string[] = [];
  let clockFormat = compileFormat(initialConfig.format);
  let tickUnit: TickUnit = 'minute';
  let lastRenderedMinute: number;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hidden = initiallyHidden;

  const render = (force = false): void => {
    const now = new Date();
    const minute = Math.floor(now.getTime() / 60_000);
    const refreshMinute = force || minute !== lastRenderedMinute;
    // Keep a single zone for the whole render, including second ticks between refreshes.
    if (refreshMinute) {
      const timeZone = configuredZone ?? effectiveTimeZone();
      if (config.timeZone !== timeZone || tooltipZones.length === 0) {
        config = { ...config, timeZone };
        tooltipZones = resolveTooltipZones(config);
      }
    }
    if (refreshMinute || clockFormat.showsSeconds) {
      item.text = withIcon(formatCompiled(now, config, clockFormat), icon, config.iconPosition);
    }
    if (refreshMinute) {
      // The main clock's accessible label and all tooltips show time to minute precision.
      item.accessibilityInformation = { label: formatAccessibleDateTime(now, config) };
      item.tooltip = buildTooltip(now, config, tooltipZones);
    }
    for (const { zone, item } of zoneItems) {
      if (refreshMinute || zone.format.showsSeconds) {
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

  const applyConfig = (nextConfig: ClockConfig, command: string | undefined): void => {
    if (config.format !== nextConfig.format) {
      clockFormat = compileFormat(nextConfig.format);
    }
    config = { ...nextConfig, locale: resolveLocale(nextConfig.locale) ?? '' };
    configuredZone = resolveTimeZone(nextConfig.timeZone);
    icon = resolveIcon(config.icon, config.customIcon);
    tooltipZones = [];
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
    item.command = command;
    // Zones are always created again: their number, order, priority and colors can all change,
    // and settings change seldom, so a diff of the old and new items is not worth it.
    zoneItems.forEach(({ item }) => item.dispose());
    zoneItems = zones.map((zone, index) => ({
      zone,
      item: createZoneItem(config, zone, index, command),
    }));
    tickUnit =
      clockFormat.showsSeconds || zones.some(zone => zone.format.showsSeconds)
        ? 'second'
        : 'minute';
    restart();
  };

  return {
    applyConfig,
    restart,
    setHidden(value: boolean): void {
      hidden = value;
      restart();
    },
    // The items can be replaced after a change of the settings.
    dispose(): void {
      clearTimeout(timer);
      item.dispose();
      zoneItems.forEach(({ item }) => item.dispose());
    },
  };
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
  command: string | undefined,
): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem(
    toStatusBarAlignment(config.alignment),
    zonePriority(statusBarPriority(config.alignment, config.priority), index),
  );
  item.name = `Own Clock: ${zone.label}`;
  item.color = toStatusBarColor(zoneColor(zone, config.color));
  item.command = command;
  return item;
}

function toStatusBarAlignment(alignment: Alignment): vscode.StatusBarAlignment {
  return alignment === 'left' ? vscode.StatusBarAlignment.Left : vscode.StatusBarAlignment.Right;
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
