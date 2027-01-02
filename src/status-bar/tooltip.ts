import { COPY_COMMAND } from '../commands/ids';
import {
  nextSharedHours,
  resolveSchedules,
  workStatus,
  type TimeRange,
} from '../date-time/work-hours';
import { isoWeekOf, monthGrid } from '../date-time/calendar';
import { toCssColor } from './color';
import {
  formatLongDate,
  formatMonthYear,
  formatOffsetDifference,
  formatTimeRange,
  formatUtcOffset,
  formatZoneTime,
  resolveLocale,
  resolveWeekStart,
  weekdayNames,
} from '../date-time/format';
import {
  configuredZoneName,
  effectiveTimeZone,
  offsetMinutesFromParts,
  resolveComparisonZones,
  resolveTimeZone,
  zonedParts,
  zoneLabel,
  type ZonedParts,
} from '../date-time/time-zone';
import type { ClockConfig } from '../config/types';
import type { ResolvedZone } from './zones';

// Today always has a color, because bold alone is hard to see in the calendar.
const DEFAULT_TODAY_COLOR = 'var(--vscode-ownClock-red)';
// Translucent and neutral, so that any color of today stays readable on it.
const TODAY_BACKGROUND = 'var(--vscode-toolbar-hoverBackground)';
// Cyan in dark themes and red in light ones, see colors in manifest/contributes.json.
const DEFAULT_HEADER_COLOR = 'var(--vscode-ownClock-tooltipHeader)';

// Theme colors instead of a fixed pastel green, so that the dots stay visible on light themes.
const IN_HOURS_COLOR = 'var(--vscode-charts-green)';
const OUTSIDE_HOURS_COLOR = 'var(--vscode-descriptionForeground)';

// Hover tables have no cell padding. HTML entities survive Markdown table cell trimming.
const CELL_PADDING = '&nbsp;&nbsp;';

// One space leaves the icon too close to the text.
const ICON_GAP = '&nbsp;&nbsp; ';

// A rule needs blank lines around it, because "text\n---" is a heading in Markdown.
const SECTION_RULE = '\n\n---\n\n';

type SharedHours =
  | { range: TimeRange; from: number; labels: Map<string, string> }
  | { range: undefined; from: number; dates: string };

/** Shared comparison order for all tooltips: main clock, then ownClock.timeZones in order. */
export function resolveTooltipContext(
  config: ClockConfig,
  mainZone = effectiveTimeZone(config.timeZone),
) {
  const additionalZones = config.timeZones.map(zone => zone.timeZone);
  // A configured name that Intl rejects falls back to another zone, so it must not label that zone.
  const mainName = configuredZoneName(
    resolveTimeZone(config.timeZone) === mainZone ? config.timeZone : '',
    mainZone,
  );
  const zones = new Map([
    [mainZone, mainName],
    ...resolveComparisonZones(mainZone, additionalZones),
  ]);
  const firstDay = config.tooltipCalendar ? resolveWeekStart(config.weekStart, config.locale) : 1;
  return {
    config: { ...config, timeZone: mainZone, locale: resolveLocale(config.locale) ?? '' },
    firstDay,
    zones,
    schedules: resolveSchedules(config, zones),
    // Keep only the latest local date per zone and week start. Settings replace this context.
    calendars: new Map<string, { date: string; markdown: string }>(),
    sharedHours: undefined as SharedHours | undefined,
  };
}

function localDate({ year, month, day }: ZonedParts) {
  return `${year}-${month}-${day}`;
}

/** A range lasts until its end. An empty search covers only the current local dates. */
function sharedHoursAt(
  date: Date,
  context: ReturnType<typeof resolveTooltipContext>,
  zones: ReadonlyMap<string, ZoneSnapshot>,
): SharedHours {
  const now = date.getTime();
  const cached = context.sharedHours;
  // The zone order is fixed for this context. Each local midnight adds a day to the search.
  const dates = () => Array.from(zones.values(), zone => localDate(zone.parts)).join('|');
  // `from` matters only when the system clock is set back.
  if (cached && now >= cached.from) {
    if (cached.range ? now < cached.range.end : cached.dates === dates()) return cached;
  }
  const range = nextSharedHours(date, context.schedules);
  context.sharedHours = range
    ? { range, from: now, labels: new Map() }
    : { range, from: now, dates: dates() };
  return context.sharedHours;
}

type WorkStatus = NonNullable<ReturnType<typeof workStatus>>;

type ZoneSnapshot = {
  timeZone: string;
  parts: ZonedParts;
  offset: number;
  copyLink: string;
  time: string;
  status: WorkStatus | undefined;
};

/** Share wall times and offsets across all tooltips for this refresh only. */
export function createTooltipRenderer(
  date: Date,
  context: ReturnType<typeof resolveTooltipContext>,
) {
  const { config } = context;
  const { locale, hourCycle } = config;
  const zones = new Map<string, ZoneSnapshot>();
  for (const [timeZone, name] of context.zones) {
    const parts = zonedParts(date, timeZone);
    const status = workStatus(parts, context.schedules.get(timeZone));
    zones.set(timeZone, {
      timeZone,
      parts,
      status,
      offset: offsetMinutesFromParts(date, parts),
      copyLink: zoneCopyLink(timeZone, name, status),
      time:
        context.zones.size > 1
          ? escapeHtml(formatZoneTime(date, { locale, hourCycle, timeZone }))
          : '',
    });
  }

  // One zone alone has nothing to share, and without work hours there are no schedules.
  const showsSharedHours = context.schedules.size > 1;
  const sharedHours = showsSharedHours ? sharedHoursAt(date, context, zones) : undefined;
  const snapshot = (timeZone: string) => {
    const zone = zones.get(timeZone);
    if (!zone) throw new Error(`Missing tooltip data for ${timeZone}`);
    return zone;
  };
  const sharedHoursText = ({ timeZone, parts }: ZoneSnapshot): string => {
    if (!sharedHours?.range) return 'Work hours overlap: none in the next 7 days';
    // The weekday may disappear at local midnight. Keep labels only for this range.
    const key = `${timeZone}:${localDate(parts)}`;
    let label = sharedHours.labels.get(key);
    if (!label) {
      label = formatTimeRange(sharedHours.range, date, { locale, hourCycle, timeZone });
      sharedHours.labels.set(key, label);
    }
    return `Work hours overlap: ${label}`;
  };

  const render = (
    zone?: Pick<ResolvedZone, 'timeZone' | 'firstDay' | 'configuredName' | 'color'>,
  ): string => {
    const timeZone = zone?.timeZone ?? config.timeZone;
    const current = snapshot(timeZone);
    const name = zone?.configuredName ?? context.zones.get(timeZone) ?? timeZone;
    const sections = [header(date, config, current, name, zone?.color)];
    if (config.tooltipCalendar) {
      const firstDay = zone?.firstDay ?? context.firstDay;
      const key = `${timeZone}:${firstDay}`;
      const today = localDate(current.parts);
      let cached = context.calendars.get(key);
      if (cached?.date !== today) {
        cached = { date: today, markdown: calendar(current.parts, config, firstDay) };
        context.calendars.set(key, cached);
      }
      sections.push(cached.markdown);
    }
    if (zones.size > 1) {
      let table = zoneTable(current, zones);
      if (showsSharedHours) {
        // A table cell and not a paragraph, so that the line starts exactly below the zone names.
        table += `\n\n<p></p>\n\n<table><tr><td>${CELL_PADDING}${escapeHtml(sharedHoursText(current))}</td></tr></table>`;
      }
      sections.push(table);
    }
    // The hover's paragraph margin keeps the last section away from the lower edge.
    return sections.join(SECTION_RULE) + '\n\n<p></p>';
  };

  // The tooltip shows the status only as an icon, and tooltip-only zones have no focusable item.
  // The shared hours are here too, so that nobody has to open the tooltip to hear them.
  let accessibleHours = '';
  for (const [id, zone] of zones) {
    if (zone.status)
      accessibleHours += `, ${zoneLabel(context.zones.get(id) ?? id)}: ${zone.status}`;
  }
  if (showsSharedHours) accessibleHours += `, ${sharedHoursText(snapshot(config.timeZone))}`;
  return Object.assign(render, { accessibleHours });
}

/**
 * Escapes Markdown characters with a backslash, including table separators and theme icons.
 */
export function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_{}[\]()#+\-.!|<>~$]/g, '\\$&');
}

function header(
  date: Date,
  config: ClockConfig,
  current: ZoneSnapshot,
  name: string,
  zoneColor = '',
): string {
  const offset = formatUtcOffset(current.offset);
  const longDate = formatLongDate(date, config.locale, current.timeZone);
  const details = `Week ${isoWeekOf(current.parts)} · ${name} (${offset})`;
  const hours = current.status
    ? `<span title="${current.status}">${hoursIcon(current.status)}</span>${ICON_GAP}`
    : '';
  // VS Code removes a font size from hover HTML, so the heading level sets the size. h3 is about
  // 17% larger than the text, h4 has the same size.
  // The zone color tells the tooltip of a zone apart from the tooltip of the main clock.
  const color =
    toCssColor(config.tooltipHeaderColor) ?? toCssColor(zoneColor) ?? DEFAULT_HEADER_COLOR;
  const title = colored(escapeMarkdown(longDate), color);
  return `### ${title}\n\n${hours}${escapeMarkdown(details)}`;
}

function calendar(today: ZonedParts, config: ClockConfig, firstDay: number): string {
  const title = formatMonthYear(today.year, today.month, config.locale);
  const head = weekdayNames(config.locale, firstDay).map(
    name => `${CELL_PADDING}${escapeHtml(name)}${CELL_PADDING}`,
  );
  const color = toCssColor(config.tooltipTodayColor) ?? DEFAULT_TODAY_COLOR;
  const rows = monthGrid(today.year, today.month, firstDay).map(row =>
    calendarRow(
      'td',
      row.map(day => {
        if (day === undefined) {
          return '';
        }
        return day === today.day ? todayCell(day, color) : String(day);
      }),
    ),
  );
  return [
    `**${escapeMarkdown(title)}**`,
    '',
    // HTML, because a Markdown table has no width and stays narrow next to a wide zone table.
    '<table width="100%">',
    `<thead>${calendarRow('th', head)}</thead>`,
    '<tbody>',
    ...rows,
    '</tbody>',
    '</table>',
  ].join('\n');
}

/**
 * Bold alone is hard to see in the small font of the hover, so today also has a color and a
 * background. VS Code drops the whole style unless the properties are in this order, without
 * spaces. It allows no padding, so the spaces inside widen the background, and `inline-block`
 * (VS Code 1.139 or later) stretches it to the line height.
 */
function todayCell(day: number, color: string): string {
  return `<span style="color:${color};background-color:${TODAY_BACKGROUND};display:inline-block;border-radius:4px;"><b>${CELL_PADDING}${day}${CELL_PADDING}</b></span>`;
}

/**
 * VS Code keeps a span style only in the exact form `color:<value>;`, so the format here must
 * not change, for example by a space after the colon.
 */
function colored(text: string, color: string): string {
  return `<span style="color:${color};">${text}</span>`;
}

function zoneCopyLink(timeZone: string, name: string, status: WorkStatus | undefined): string {
  const icon = status ? hoursIcon(status) + ICON_GAP : '';
  const title = status ? `Copy time · ${status}` : 'Copy time';
  const args = encodeURIComponent(JSON.stringify([{ timeZone }]));
  return `<a href="command:${COPY_COMMAND}?${args}" title="${title}">${icon}${escapeHtml(zoneLabel(name))}</a>`;
}

/** Two shapes, so that the status does not depend on the color alone. */
function hoursIcon(status: WorkStatus): string {
  return status === 'Within work hours'
    ? colored('$(circle-large-filled)', IN_HOURS_COLOR)
    : colored('$(circle-large-outline)', OUTSIDE_HOURS_COLOR);
}

function zoneTable(current: ZoneSnapshot, zones: ReadonlyMap<string, ZoneSnapshot>): string {
  const rows: string[] = [];
  for (const zone of zones.values()) {
    if (zone === current) {
      continue;
    }
    const difference = formatOffsetDifference(zone.offset - current.offset);
    rows.push(
      `<tr><td>${CELL_PADDING}${zone.copyLink}</td><td>${CELL_PADDING}${zone.time}</td><td>${CELL_PADDING}${escapeHtml(difference)}</td></tr>`,
    );
  }
  return [
    // Use the hover's paragraph margin above the table, like the calendar title.
    '<p></p>',
    '',
    // VS Code preserves the width attribute on tables in Markdown tooltips.
    '<table width="100%">',
    `<thead><tr><th align="left">${CELL_PADDING}Time zone</th><th align="left">${CELL_PADDING}Time</th><th align="left">${CELL_PADDING}Difference</th></tr></thead>`,
    '<tbody>',
    ...rows,
    '</tbody>',
    '</table>',
  ].join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('$', '&#36;');
}

/** Centered, so that the days stand in the middle under the padded names. */
function calendarRow(tag: 'th' | 'td', cells: readonly string[]): string {
  return `<tr>${cells.map(cell => `<${tag} align="center">${cell}</${tag}>`).join('')}</tr>`;
}
