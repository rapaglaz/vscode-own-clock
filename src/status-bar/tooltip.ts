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
import type { ClickAction, ClockConfig } from '../config/types';
import type { ResolvedZone } from './zones';

const CLICK_HINTS: Record<ClickAction, string | undefined> = {
  copy: 'Click to copy',
  insert: 'Click to insert',
  none: undefined,
};

const ZONE_CLICK_HINTS: Record<ClickAction, string | undefined> = {
  copy: 'Click to copy in this time zone',
  insert: 'Click to insert in this time zone',
  none: undefined,
};

// Red of the theme: the default text color of the status bar can be invisible on the hover
// background, for example white text on a light theme.
const DEFAULT_HIGHLIGHT_COLOR = 'var(--vscode-charts-red)';

// Hover tables have no cell padding. HTML entities survive Markdown table cell trimming.
const CELL_PADDING = '&nbsp;&nbsp;';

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

type ZoneSnapshot = {
  timeZone: string;
  parts: ZonedParts;
  offset: number;
  copyLink: string;
  time: string;
  status: string | undefined;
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
    zones.set(timeZone, {
      timeZone,
      parts,
      status: workStatus(parts, context.schedules.get(timeZone)),
      offset: offsetMinutesFromParts(date, parts),
      copyLink: zoneCopyLink(timeZone, name),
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
      sections.push(zoneTable(current, zones, context.schedules.size > 0));
    }
    const hints = zone === undefined ? CLICK_HINTS : ZONE_CLICK_HINTS;
    const hint = hints[config.clickAction];
    if (hint !== undefined) {
      sections.push(`_${hint}_`);
    }
    return sections.join(SECTION_RULE);
  };

  // Tooltip-only zones have no focusable item of their own.
  let accessibleHours = '';
  if (zones.size > 1 && context.schedules.size) {
    for (const [id, zone] of zones) {
      if (id !== config.timeZone && zone.status)
        accessibleHours += `, ${zoneLabel(context.zones.get(id) ?? id)}: ${zone.status}`;
    }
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
  // Hover HTML has no font size: h4 has the size of the text, so a color makes the date stand out.
  const title = colored(escapeMarkdown(longDate), headerColor(config));
  return `#### ${title}\n\n${escapeMarkdown(details)}`;
}

function calendar(today: ZonedParts, config: ClockConfig, firstDay: number): string {
  const title = formatMonthYear(today.year, today.month, config.locale);
  const head = weekdayNames(config.locale, firstDay).map(
    name => `${CELL_PADDING}${escapeMarkdown(name)}${CELL_PADDING}`,
  );
  const color = todayColor(config);
  const rows = monthGrid(today.year, today.month, firstDay).map(row =>
    tableRow(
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
    tableRow(head),
    // Centered, so that the days stand in the middle under the padded names.
    tableRow(head.map(() => ':---:')),
    ...rows,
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

function zoneCopyLink(timeZone: string, name: string): string {
  const args = encodeURIComponent(JSON.stringify([{ timeZone }]));
  return `<a href="command:${COPY_COMMAND}?${args}" title="Copy time">$(globe) ${escapeHtml(zoneLabel(name))}</a>`;
}

function zoneTable(
  current: ZoneSnapshot,
  zones: ReadonlyMap<string, ZoneSnapshot>,
  showHours: boolean,
): string {
  const rows: string[] = [];
  for (const zone of zones.values()) {
    if (zone === current) {
      continue;
    }
    const difference = formatOffsetDifference(zone.offset - current.offset);
    const marker = showHours ? `<td>${CELL_PADDING}${zone.status ?? '—'}</td>` : '';
    rows.push(
      `<tr><td>${CELL_PADDING}${zone.copyLink}</td><td>${CELL_PADDING}${zone.time}</td><td>${CELL_PADDING}${escapeHtml(difference)}</td>${marker}</tr>`,
    );
  }
  return [
    // Use the hover's paragraph margin above the table, like the calendar title.
    '<p></p>',
    '',
    // VS Code preserves the width attribute on tables in Markdown tooltips.
    '<table width="100%">',
    `<thead><tr><th align="left">${CELL_PADDING}Time zone</th><th align="left">${CELL_PADDING}Time</th><th align="left">${CELL_PADDING}Difference</th>${showHours ? `<th align="left">${CELL_PADDING}Work hours</th>` : ''}</tr></thead>`,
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

function tableRow(cells: readonly string[]): string {
  return `| ${cells.join(' | ')} |`;
}
