import * as vscode from 'vscode';
import { COPY_COMMAND } from '../commands/ids';
import { statusBarPriority } from '../config/normalize';
import type { Alignment, ClockConfig } from '../config/types';
import { compileFormat, formatAccessibleDateTime, formatCompiled } from '../date-time/format';
import { effectiveTimeZone, resolveTimeZone } from '../date-time/time-zone';
import { parseColor } from './color';
import { resolveIcon, withIcon } from './icon';
import { createClockSchedule } from './schedule';
import { createTooltipRenderer, resolveTooltipContext } from './tooltip';
import {
  resolveStatusBarZones,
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
  let settings = initialConfig;
  let configuredZone: string | undefined;
  let icon = '';
  let item = createItem(settings);
  let zoneItems: ZoneItem[] = [];
  let tooltipContext: ReturnType<typeof resolveTooltipContext> | undefined;
  let clockFormat = compileFormat(initialConfig.format);
  let hidden = initiallyHidden;

  const schedule = createClockSchedule((now, refreshMinute) => {
    // Keep a single zone for the whole render, including second ticks between refreshes.
    if (!tooltipContext || refreshMinute) {
      const timeZone = configuredZone ?? effectiveTimeZone();
      if (!tooltipContext || tooltipContext.config.timeZone !== timeZone) {
        tooltipContext = resolveTooltipContext(settings, timeZone);
      }
    }
    const { config } = tooltipContext;
    if (refreshMinute || clockFormat.showsSeconds) {
      item.text = withIcon(formatCompiled(now, config, clockFormat), icon, config.iconPosition);
    }
    const renderTooltip = refreshMinute ? createTooltipRenderer(now, tooltipContext) : undefined;
    if (renderTooltip) {
      // The main clock's accessible label and all tooltips show time to minute precision.
      item.accessibilityInformation = {
        label: formatAccessibleDateTime(now, config) + renderTooltip.accessibleHours,
      };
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
  });

  // A hidden clock has no timer, so that it costs nothing while nobody sees it.
  const restart = (): void => {
    if (hidden) {
      schedule.stop();
      item.hide();
      zoneItems.forEach(({ item, separator }) => {
        separator?.hide();
        item.hide();
      });
      return;
    }
    const showsSeconds =
      clockFormat.showsSeconds || zoneItems.some(({ zone }) => zone.format.showsSeconds);
    schedule.restart(showsSeconds ? 'second' : 'minute');
    item.show();
    zoneItems.forEach(({ item, separator }) => {
      separator?.show();
      item.show();
    });
  };

  const applyConfig = (
    config: ClockConfig,
    command: string | undefined,
    zonesChanged: boolean,
  ): void => {
    if (settings.format !== config.format) {
      clockFormat = compileFormat(config.format);
    }
    settings = config;
    configuredZone = resolveTimeZone(config.timeZone);
    icon = resolveIcon(config.icon, config.customIcon);
    tooltipContext = undefined;
    // Alignment and priority of a status bar item are read-only, so a change needs a new item.
    const moved =
      item.alignment !== toStatusBarAlignment(config.alignment) ||
      item.priority !== statusBarPriority(config.alignment, config.priority);
    if (moved) {
      item.dispose();
      item = createItem(config);
    }
    const clockColor = toStatusBarColor(config.color);
    const separatorColor = toStatusBarColor(config.statusBarTimeZoneSeparatorColor) ?? clockColor;
    item.color = clockColor;
    item.command = command;

    const separatorText = config.statusBarTimeZoneSeparator.trim();
    if (moved || zonesChanged) {
      zoneItems.forEach(disposeZoneItem);
      zoneItems = resolveStatusBarZones(config.timeZones.filter(zone => zone.showInStatusBar)).map(
        (zone, index) => ({
          zone,
          separator: separatorText ? createSeparatorItem(config, zone, index) : undefined,
          item: createZoneItem(config, zone, index),
        }),
      );
    }
    zoneItems.forEach((entry, index) => {
      const { zone, item } = entry;
      item.color = toStatusBarColor(zoneColor(zone, config.color));
      item.command = command && {
        command,
        title: config.clickAction === 'copy' ? 'Copy Date and Time' : 'Insert Date and Time',
        arguments: [{ timeZone: zone.timeZone }],
      };
      if (separatorText) {
        const separator = (entry.separator ??= createSeparatorItem(config, zone, index));
        separator.text = separatorText;
        separator.color = separatorColor;
        separator.command = command;
      } else {
        entry.separator?.dispose();
        entry.separator = undefined;
      }
    });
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
      schedule.stop();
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
): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem(
    toStatusBarAlignment(config.alignment),
    zonePriority(statusBarPriority(config.alignment, config.priority), index),
  );
  item.name = `Own Clock: ${zone.label}`;
  return item;
}

/** A separate item lets the separator have its own color. */
function createSeparatorItem(
  config: ClockConfig,
  zone: ResolvedZone,
  index: number,
): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem(
    toStatusBarAlignment(config.alignment),
    separatorPriority(statusBarPriority(config.alignment, config.priority), index),
  );
  item.name = `Own Clock: ${zone.label} separator`;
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
  tooltip.isTrusted = { enabledCommands: [COPY_COMMAND] };
  return tooltip;
}
