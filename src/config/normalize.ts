import { resolveTimeZone } from '../date-time/time-zone';
import { DEFAULT_FORMAT, isHourCycle, isWeekStart } from '../date-time/format';
import type {
  Alignment,
  ClickAction,
  ClockConfig,
  IconMode,
  IconPosition,
  TimeZoneEntry,
} from './types';

/** Low enough to put the clock at the outer edge, past the items of most other extensions. */
export const DEFAULT_PRIORITY = -10_000;

// Keep in sync with the default of ownClock.insertFormats in manifest/settings.json.
export const DEFAULT_INSERT_FORMATS: readonly string[] = [
  'iso',
  'rfc3339',
  'datetime',
  'YYYY-MM-DD',
  'YYYY-MM-DD HH:mm:ss',
  'HH:mm',
];

export type RawConfig = Partial<Record<keyof ClockConfig, unknown>>;

export function isAlignment(value: unknown): value is Alignment {
  return value === 'left' || value === 'right';
}

export function isClickAction(value: unknown): value is ClickAction {
  return value === 'copy' || value === 'insert' || value === 'none';
}

export function isIconMode(value: unknown): value is IconMode {
  return value === 'none' || value === 'default' || value === 'custom';
}

export function isIconPosition(value: unknown): value is IconPosition {
  return value === 'before' || value === 'after';
}

/**
 * Turns raw setting values into a valid config. settings.json accepts any value from the
 * user, and a wrong type must not break the clock, so every invalid value gets its default.
 */
export function normalizeConfig(raw: RawConfig): ClockConfig {
  return {
    format: asString(raw.format, DEFAULT_FORMAT),
    color: asString(raw.color, ''),
    colorLight: asString(raw.colorLight, ''),
    locale: asString(raw.locale, ''),
    timeZone: asString(raw.timeZone, ''),
    workHours: asWorkHours(raw.workHours) ?? '',
    timeZones: asZoneArray(raw.timeZones),
    statusBarTimeZoneSeparator: asString(raw.statusBarTimeZoneSeparator, '|'),
    statusBarTimeZoneSeparatorColor: asString(raw.statusBarTimeZoneSeparatorColor, ''),
    statusBarTimeZoneSeparatorColorLight: asString(raw.statusBarTimeZoneSeparatorColorLight, ''),
    tooltipCalendar: asBoolean(raw.tooltipCalendar, true),
    weekStart: isWeekStart(raw.weekStart) ? raw.weekStart : 'default',
    tooltipTodayColor: asString(raw.tooltipTodayColor, ''),
    tooltipTodayColorLight: asString(raw.tooltipTodayColorLight, ''),
    tooltipHeaderColor: asString(raw.tooltipHeaderColor, ''),
    tooltipHeaderColorLight: asString(raw.tooltipHeaderColorLight, ''),
    hourCycle: isHourCycle(raw.hourCycle) ? raw.hourCycle : 'auto',
    icon: isIconMode(raw.icon) ? raw.icon : 'none',
    customIcon: asString(raw.customIcon, ''),
    iconPosition: isIconPosition(raw.iconPosition) ? raw.iconPosition : 'before',
    alignment: isAlignment(raw.alignment) ? raw.alignment : 'right',
    clickAction: isClickAction(raw.clickAction) ? raw.clickAction : 'copy',
    copyFormat: asString(raw.copyFormat, ''),
    priority:
      typeof raw.priority === 'number' && Number.isFinite(raw.priority)
        ? raw.priority
        : DEFAULT_PRIORITY,
    insertFormats: asStringArray(raw.insertFormats, DEFAULT_INSERT_FORMATS),
  };
}

/**
 * Converts the setting into the priority of VS Code. VS Code shows a higher priority more to
 * the left on both sides. The setting means "lower = closer to the outer edge" instead, so that
 * one default works on both sides; on the left side the sign is inverted.
 */
export function statusBarPriority(alignment: Alignment, priority: number): number {
  // `0 - priority` instead of `-priority`, so that 0 stays 0 and never becomes -0.
  return alignment === 'right' ? priority : 0 - priority;
}

function asWorkHours(value: unknown) {
  return typeof value === 'string' &&
    /^(?:$|(?!(\d{2}:\d{2})-\1$)(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$)/.test(value)
    ? value
    : undefined;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

/**
 * Entries of ownClock.timeZones: an IANA name as a string, or an object with `timeZone` and
 * optional `label`, `showLabel`, `format`, `copyFormat`, `color`, `colorLight`, `weekStart` and
 * `showInStatusBar`.
 */
export function asZoneArray(value: unknown): TimeZoneEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const zones: TimeZoneEntry[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const entry: unknown = typeof item === 'string' ? { timeZone: item } : item;
    if (
      typeof entry !== 'object' ||
      entry === null ||
      !('timeZone' in entry) ||
      typeof entry.timeZone !== 'string'
    )
      continue;
    const id = resolveTimeZone(entry.timeZone);
    if (id === undefined || seen.has(id)) continue;
    seen.add(id);
    zones.push({
      timeZone: entry.timeZone,
      label: 'label' in entry ? asString(entry.label, '') : '',
      showLabel: !('showLabel' in entry) || entry.showLabel !== false,
      format: 'format' in entry ? asString(entry.format, '') : '',
      copyFormat: 'copyFormat' in entry ? asString(entry.copyFormat, '') : '',
      color: 'color' in entry ? asString(entry.color, '') : '',
      colorLight: 'colorLight' in entry ? asString(entry.colorLight, '') : '',
      // Also `monday`, because the global setting ownClock.weekStart has this value.
      weekStart:
        'weekStart' in entry && (entry.weekStart === 'mon' || entry.weekStart === 'monday')
          ? 'mon'
          : 'default',
      showInStatusBar: !('showInStatusBar' in entry) || entry.showInStatusBar !== false,
    });
  }
  return zones;
}

// A single wrong entry drops only this entry, so that the other formats stay usable.
function asStringArray(value: unknown, fallback: readonly string[]): string[] {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  return value.filter((item): item is string => typeof item === 'string');
}
