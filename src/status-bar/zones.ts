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
  /** False leaves only the time in the status bar. */
  showLabel: boolean;
  format: CompiledFormat;
  /** Hex color, CSS color name or theme color ID. Empty uses the theme default. */
  color: string;
  /** First day of the tooltip calendar as an ISO weekday number. */
  firstDay: number;
};

// Steps between the priorities of the zones. Small enough that 999 zones stay between the
// clock and an item of another extension at the next integer priority.
const ZONE_PRIORITY_STEP = 1 / 1000;

// An en space is about twice as wide as a normal space. Label and time have the same color, because
// a status bar item has only one, so the gap must show where the time starts.
const LABEL_GAP = '\u2002';

/**
 * Time zones for the status bar: unknown names are left out, the label defaults to the city of
 * the IANA name and the format to the `time` preset. The clock hides its own zone when rendering.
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
        showLabel: zone.showLabel,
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
 * Label and time of one zone, for example "London 21:41". Locale and hour cycle of the clock apply.
 * The accessible label always names the zone, because a time alone does not tell a screen reader
 * user which zone it belongs to.
 */
export function zoneText(
  date: Date,
  config: ClockConfig,
  zone: ResolvedZone,
): { text: string; accessibleLabel: string } {
  const time = formatCompiled(
    date,
    {
      locale: config.locale,
      hourCycle: config.hourCycle,
      timeZone: zone.timeZone,
    },
    zone.format,
  );
  const accessibleLabel = zone.label + LABEL_GAP + time;
  return { text: zone.showLabel ? accessibleLabel : time, accessibleLabel };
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
