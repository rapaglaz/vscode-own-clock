import { isHourCycle, isWeekStart } from '../date-time/format';
import type {
  Alignment,
  ClickAction,
  ClockConfig,
  IconMode,
  IconPosition,
  StatusBarZone,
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

export type RawConfig = {
  format?: unknown;
  color?: unknown;
  locale?: unknown;
  hourCycle?: unknown;
  icon?: unknown;
  customIcon?: unknown;
  iconPosition?: unknown;
  alignment?: unknown;
  clickAction?: unknown;
  priority?: unknown;
  insertFormats?: unknown;
  copyFormat?: unknown;
  timeZone?: unknown;
  extraTimeZones?: unknown;
  statusBarTimeZones?: unknown;
  statusBarTimeZoneSeparator?: unknown;
  statusBarTimeZoneSeparatorColor?: unknown;
  tooltipCalendar?: unknown;
  weekStart?: unknown;
  tooltipTodayColor?: unknown;
  tooltipHeaderColor?: unknown;
};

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
    format: asString(raw.format, 'time'),
    color: asString(raw.color, ''),
    locale: asString(raw.locale, ''),
    timeZone: asString(raw.timeZone, ''),
    extraTimeZones: asStringArray(raw.extraTimeZones, []),
    statusBarTimeZones: asZoneArray(raw.statusBarTimeZones),
    statusBarTimeZoneSeparator: asString(raw.statusBarTimeZoneSeparator, ''),
    statusBarTimeZoneSeparatorColor: asString(raw.statusBarTimeZoneSeparatorColor, ''),
    tooltipCalendar: asBoolean(raw.tooltipCalendar, true),
    weekStart: isWeekStart(raw.weekStart) ? raw.weekStart : 'default',
    tooltipTodayColor: asString(raw.tooltipTodayColor, ''),
    tooltipHeaderColor: asString(raw.tooltipHeaderColor, ''),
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

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

/**
 * Entries of ownClock.statusBarTimeZones: an IANA name as a string, or an object with
 * `timeZone` and optional `label`, `format`, `color` and `weekStart`.
 */
function asZoneArray(value: unknown): StatusBarZone[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const zones: StatusBarZone[] = [];
  for (const entry of value) {
    if (typeof entry === 'string') {
      zones.push({ timeZone: entry, label: '', format: '', color: '', weekStart: 'default' });
    } else if (typeof entry === 'object' && entry !== null && 'timeZone' in entry) {
      if (typeof entry.timeZone === 'string') {
        zones.push({
          timeZone: entry.timeZone,
          label: 'label' in entry ? asString(entry.label, '') : '',
          format: 'format' in entry ? asString(entry.format, '') : '',
          color: 'color' in entry ? asString(entry.color, '') : '',
          weekStart: 'weekStart' in entry && entry.weekStart === 'mon' ? 'mon' : 'default',
        });
      }
    }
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
