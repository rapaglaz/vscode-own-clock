import { COPY_COMMAND } from '../commands/ids';
import { resolveSchedules, workStatus } from '../date-time/work-hours';
import { isoWeekOf, monthGrid } from '../date-time/calendar';
import { toCssColor } from './color';
import {
  formatLongDate,
  formatMonthYear,
  formatOffsetDifference,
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

// Red of the theme: the default text color of the status bar can be invisible on the hover
// background, for example white text on a light theme.
const DEFAULT_HIGHLIGHT_COLOR = 'var(--vscode-charts-red)';

// Theme colors instead of a fixed pastel green, so that the dots stay visible on light themes.
const IN_HOURS_COLOR = 'var(--vscode-charts-green)';
const OUTSIDE_HOURS_COLOR = 'var(--vscode-descriptionForeground)';

// Hover tables have no cell padding. HTML entities survive Markdown table cell trimming.
const CELL_PADDING = '&nbsp;&nbsp;';

// One space leaves the icon too close to the text.
const ICON_GAP = '&nbsp;&nbsp; ';

// A rule needs blank lines around it, because "text\n---" is a heading in Markdown.
const SECTION_RULE = '\n\n---\n\n';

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
  };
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

  const render = (
    zone?: Pick<ResolvedZone, 'timeZone' | 'firstDay' | 'configuredName'>,
  ): string => {
    const timeZone = zone?.timeZone ?? config.timeZone;
    const current = zones.get(timeZone);
    if (!current) {
      throw new Error(`Missing tooltip data for ${timeZone}`);
    }
    const name = zone?.configuredName ?? context.zones.get(timeZone) ?? timeZone;
    const sections = [header(date, config, current, name)];
    if (config.tooltipCalendar) {
      const firstDay = zone?.firstDay ?? context.firstDay;
      const key = `${timeZone}:${firstDay}`;
      const { year, month, day } = current.parts;
      const localDate = `${year}-${month}-${day}`;
      let cached = context.calendars.get(key);
      if (cached?.date !== localDate) {
        cached = { date: localDate, markdown: calendar(current.parts, config, firstDay) };
        context.calendars.set(key, cached);
      }
      sections.push(cached.markdown);
    }
    if (zones.size > 1) {
      sections.push(zoneTable(current, zones));
    }
    // The hover's paragraph margin keeps the last section away from the lower edge.
    return sections.join(SECTION_RULE) + '\n\n<p></p>';
  };

  // The tooltip shows the status only as an icon, and tooltip-only zones have no focusable item.
  let accessibleHours = '';
  for (const [id, zone] of zones) {
    if (zone.status)
      accessibleHours += `, ${zoneLabel(context.zones.get(id) ?? id)}: ${zone.status}`;
  }
  return Object.assign(render, { accessibleHours });
}

/**
 * Escapes Markdown characters with a backslash, including table separators and theme icons.
 */
export function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_{}[\]()#+\-.!|<>~$]/g, '\\$&');
}

function header(date: Date, config: ClockConfig, current: ZoneSnapshot, name: string): string {
  const offset = formatUtcOffset(current.offset);
  const longDate = formatLongDate(date, config.locale, current.timeZone);
  const details = `Week ${isoWeekOf(current.parts)} · ${name} (${offset})`;
  const hours = current.status
    ? `<span title="${current.status}">${hoursIcon(current.status)}</span>${ICON_GAP}`
    : '';
  // Hover HTML has no font size: h4 has the size of the text, so a color makes the date stand out.
  const title = colored(escapeMarkdown(longDate), headerColor(config));
  return `#### ${title}\n\n${hours}${escapeMarkdown(details)}`;
}

function calendar(today: ZonedParts, config: ClockConfig, firstDay: number): string {
  const title = formatMonthYear(today.year, today.month, config.locale);
  const head = weekdayNames(config.locale, firstDay).map(
    name => `${CELL_PADDING}${escapeHtml(name)}${CELL_PADDING}`,
  );
  const color = todayColor(config);
  const rows = monthGrid(today.year, today.month, firstDay).map(row =>
    calendarRow(
      'td',
      row.map(day => {
        if (day === undefined) {
          return '';
        }
        // Bold and inline code are not visible in the table cells of the hover, a color is.
        return day === today.day ? colored(`<b>${day}</b>`, color) : String(day);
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
 * VS Code keeps a span style only in the exact form `color:<value>;`, so the format here must
 * not change, for example by a space after the colon.
 */
function colored(text: string, color: string): string {
  return `<span style="color:${color};">${text}</span>`;
}

function headerColor(config: ClockConfig): string {
  return settingColor(config.tooltipHeaderColor, config);
}

function todayColor(config: ClockConfig): string {
  return settingColor(config.tooltipTodayColor, config);
}

/** The color setting, then the color of the clock, then the red of the theme. */
function settingColor(value: string, config: ClockConfig): string {
  return toCssColor(value) ?? toCssColor(config.color) ?? DEFAULT_HIGHLIGHT_COLOR;
}

function zoneCopyLink(timeZone: string, name: string, status: WorkStatus | undefined): string {
  const icon = status ? hoursIcon(status) : '$(globe)';
  const title = status ? `Copy time · ${status}` : 'Copy time';
  const args = encodeURIComponent(JSON.stringify([{ timeZone }]));
  return `<a href="command:${COPY_COMMAND}?${args}" title="${title}">${icon}${ICON_GAP}${escapeHtml(zoneLabel(name))}</a>`;
}

/** Two shapes, so that the status does not depend on the color alone. */
function hoursIcon(status: WorkStatus): string {
  return status === 'In hours'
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
