import { parseColor } from './color';
import {
  compileFormat,
  formatCompiled,
  type CompiledFormat,
  resolveWeekStart,
} from '../date-time/format';
import {
  configuredZoneName,
  resolveTimeZone,
  zoneLabel,
  zoneTerritory,
} from '../date-time/time-zone';
import type { ClockConfig, TimeZoneEntry } from '../config/types';

/** A time zone of the status bar with a known IANA name and all defaults applied. */
export type ResolvedZone = {
  /** Canonical IANA name. */
  timeZone: string;
  configuredName: string;
  label: string;
  format: CompiledFormat;
  /** Hex color, CSS color name or theme color ID. Empty uses the main clock color. */
  color: string;
  /** First day of the tooltip calendar as an ISO weekday number. */
  firstDay: number;
};

// Steps between the priorities of the zones. Small enough that a thousand zones stay between the
// clock and an item of another extension at the next integer priority.
const ZONE_PRIORITY_STEP = 1 / 1000;

/**
 * Time zones for the status bar: unknown names are left out, the label defaults to the city of
 * the IANA name and the format to the `time` preset. The time zone of the clock stays, because
 * the user lists these zones explicitly, for example to show the own zone with a label.
 */
export function resolveStatusBarZones(zones: readonly TimeZoneEntry[]): ResolvedZone[] {
  const result: ResolvedZone[] = [];
  for (const zone of zones) {
    const timeZone = resolveTimeZone(zone.timeZone);
    if (timeZone !== undefined) {
      const name = configuredZoneName(zone.timeZone, timeZone);
      const territory = zoneTerritory(name, timeZone) ?? '001';
      result.push({
        timeZone,
        configuredName: name,
        label: zone.label.trim() || zoneLabel(name),
        format: compileFormat(zone.format),
        color: zone.color.trim(),
        firstDay: resolveWeekStart(
          zone.weekStart === 'mon' ? 'monday' : 'default',
          `und-${territory}`,
        ),
      });
    }
  }
  return result;
}

/**
 * Label and time of one zone, for example "London 21:41", for the status bar and for screen
 * readers. Locale and hour cycle of the clock apply.
 */
export function zoneText(date: Date, config: ClockConfig, zone: ResolvedZone): string {
  const time = formatCompiled(
    date,
    {
      locale: config.locale,
      hourCycle: config.hourCycle,
      timeZone: zone.timeZone,
    },
    zone.format,
  );
  return `${zone.label} ${time}`;
}

/**
 * Priority of VS Code for the zone at `index`, from the priority of VS Code of the clock. VS Code
 * puts a higher priority more to the left on both sides, so a slightly lower priority puts the
 * zones right after the clock, in the order of the setting.
 */
export function zonePriority(clockPriority: number, index: number): number {
  return clockPriority - (index + 1) * ZONE_PRIORITY_STEP;
}

/** Priority of the separator before the zone at `index`: between the zone and the item before it. */
export function separatorPriority(clockPriority: number, index: number): number {
  return zonePriority(clockPriority, index) + ZONE_PRIORITY_STEP / 2;
}

/**
 * Color setting of a separator. The separator is its own item, because an item of VS Code has
 * only one color. An empty or malformed value uses the following zone’s color.
 */
export function separatorColor(color: string, zone: ResolvedZone, clockColor: string): string {
  return parseColor(color).kind === 'default' ? zoneColor(zone, clockColor) : color;
}

/**
 * An empty or malformed zone color falls back to the main clock color, so that a typo keeps the
 * look of the clock and not the theme default.
 */
export function zoneColor(zone: ResolvedZone, clockColor: string): string {
  return parseColor(zone.color).kind === 'default' ? clockColor : zone.color;
}
