import * as vscode from 'vscode';
import { statusBarPriority } from '../config/normalize';
import type { Alignment, ClockConfig } from '../config/types';
import {
  compileFormat,
  formatAccessibleDateTime,
  formatCompiled,
  resolveLocale,
} from '../date-time/format';
import { effectiveTimeZone, resolveTimeZone } from '../date-time/time-zone';
import { parseColor } from './color';
import { resolveIcon, withIcon } from './icon';
import { msUntilNextTick, type TickUnit } from './schedule';
import { createTooltipRenderer, resolveTooltipZones } from './tooltip';
import {
  resolveStatusBarZones,
  separatorColor,
  separatorPriority,
  zoneColor,
  zonePriority,
  zoneText,
  type ResolvedZone,
} from './zones';

type ZoneItem = {
  zone: ResolvedZone;
  item: vscode.StatusBarItem;
  /** Undefined for an empty separator setting. */
  separator: vscode.StatusBarItem | undefined;
};

export function createClock(initialConfig: ClockConfig, initiallyHidden: boolean) {
  let config = initialConfig;
  let configuredZone: string | undefined;
  let icon = '';
  let item = createItem(config);
  let zoneItems: ZoneItem[] = [];
  let tooltipZones = new Map<string, string>();
  let clockFormat = compileFormat(initialConfig.format);
  let tickUnit: TickUnit = 'minute';
  let lastRenderedMinute: number;
  let renderFailed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hidden = initiallyHidden;

  const render = (now: Date, force: boolean): void => {
    const minute = Math.floor(now.getTime() / 60_000);
    const refreshMinute = force || minute !== lastRenderedMinute;
    // Keep a single zone for the whole render, including second ticks between refreshes.
    if (refreshMinute) {
      const timeZone = configuredZone ?? effectiveTimeZone();
      if (config.timeZone !== timeZone || tooltipZones.size === 0) {
        const name = configuredZone ? config.timeZone : timeZone;
        config = { ...config, timeZone };
        tooltipZones = resolveTooltipZones(config, name);
      }
    }
    if (refreshMinute || clockFormat.showsSeconds) {
      item.text = withIcon(formatCompiled(now, config, clockFormat), icon, config.iconPosition);
    }
    const renderTooltip = refreshMinute
      ? createTooltipRenderer(now, config, tooltipZones)
      : undefined;
    if (renderTooltip) {
      // The main clock's accessible label and all tooltips show time to minute precision.
      item.accessibilityInformation = { label: formatAccessibleDateTime(now, config) };
      item.tooltip = buildTooltip(renderTooltip());
    }
    for (const { zone, item } of zoneItems) {
      if (refreshMinute || zone.format.showsSeconds) {
        const text = zoneText(now, config, zone);
        item.text = text;
        item.accessibilityInformation = { label: text };
      }
      if (renderTooltip) {
        item.tooltip = buildTooltip(renderTooltip(zone));
      }
    }
    lastRenderedMinute = minute;
  };

  const tick = (force = false): void => {
    const now = new Date();
    const started = now.getTime();
    const deadline = started + msUntilNextTick(started, tickUnit);
    try {
      render(now, force || renderFailed);
      renderFailed = false;
    } catch (error) {
      if (!renderFailed) {
        console.error('Own Clock: could not refresh the clock.', error);
      }
      renderFailed = true;
      // Wait for the next boundary to avoid a tight retry loop on slow failures.
      timer = setTimeout(tick, msUntilNextTick(Date.now(), tickUnit));
      return;
    }
    // Catch up immediately if rendering crossed the boundary or the system clock went back.
    const finished = Date.now();
    const delay = finished < started ? 0 : Math.max(0, deadline - finished);
    timer = setTimeout(tick, delay);
  };

  // A hidden clock has no timer, so that it costs nothing while nobody sees it.
  const restart = (): void => {
    clearTimeout(timer);
    if (hidden) {
      item.hide();
      zoneItems.forEach(({ item, separator }) => {
        separator?.hide();
        item.hide();
      });
      return;
    }
    tick(true);
    item.show();
    zoneItems.forEach(({ item, separator }) => {
      separator?.show();
      item.show();
    });
  };

  const applyConfig = (nextConfig: ClockConfig, command: string | undefined): void => {
    if (config.format !== nextConfig.format) {
      clockFormat = compileFormat(nextConfig.format);
    }
    config = { ...nextConfig, locale: resolveLocale(nextConfig.locale) ?? '' };
    configuredZone = resolveTimeZone(nextConfig.timeZone);
    icon = resolveIcon(config.icon, config.customIcon);
    tooltipZones.clear();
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
    zoneItems.forEach(disposeZoneItem);
    zoneItems = zones.map((zone, index) => ({
      zone,
      separator: createSeparatorItem(config, zone, index, command),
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
      zoneItems.forEach(disposeZoneItem);
    },
  };
}

function disposeZoneItem({ item, separator }: ZoneItem): void {
  separator?.dispose();
  item.dispose();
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

/**
 * The separator is a separate item, so that it can have another color than the zone. VS Code
 * supplies the gap on both sides. The text never changes, so it is set only here.
 */
function createSeparatorItem(
  config: ClockConfig,
  zone: ResolvedZone,
  index: number,
  command: string | undefined,
): vscode.StatusBarItem | undefined {
  const text = config.statusBarTimeZoneSeparator.trim();
  if (text === '') {
    return undefined;
  }
  const item = vscode.window.createStatusBarItem(
    toStatusBarAlignment(config.alignment),
    separatorPriority(statusBarPriority(config.alignment, config.priority), index),
  );
  item.name = `Own Clock: ${zone.label} separator`;
  item.text = text;
  item.color = toStatusBarColor(
    separatorColor(config.statusBarTimeZoneSeparatorColor, zone, config.color),
  );
  // The separator stays clickable, like the zone after it.
  item.command = command;
  // Screen readers skip the separator and read only label and time of the zones.
  item.accessibilityInformation = { label: '', role: 'presentation' };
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

function buildTooltip(markdown: string): vscode.MarkdownString {
  // The second argument enables theme icons like $(globe) in the table of time zones.
  const tooltip = new vscode.MarkdownString(markdown, true);
  // Needed for the colored span of today. The Markdown comes from our own code, and names from
  // Intl are escaped, so no foreign HTML gets in.
  tooltip.supportHtml = true;
  return tooltip;
}
