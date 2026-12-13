import { monthGrid } from '../date-time/calendar';
import { toCssColor } from './color';
import {
  effectiveTimeZone,
  formatLongDate,
  formatMonthYear,
  formatOffsetDifference,
  formatUtcOffset,
  formatZoneTime,
  isoWeek,
  resolveExtraZones,
  resolveTimeZone,
  resolveWeekStart,
  weekdayNames,
  zonedParts,
  zoneLabel,
  zoneOffsetMinutes,
} from '../date-time/format';
import type { ClickAction, ClockConfig } from '../config/types';
import type { ResolvedZone } from './zones';

const CLICK_HINTS: Record<ClickAction, string | undefined> = {
  copy: 'Click to copy',
  insert: 'Click to insert',
  none: undefined,
};

const ZONE_CLICK_HINTS: Record<ClickAction, string | undefined> = {
  copy: 'Click to copy from the main clock',
  insert: 'Click to insert from the main clock',
  none: undefined,
};

// Red of the theme: the default text color of the status bar can be invisible on the hover
// background, for example white text on a light theme.
const DEFAULT_HIGHLIGHT_COLOR = 'var(--vscode-charts-red)';

// Hover tables have no cell padding. HTML entities survive Markdown table cell trimming.
const CELL_PADDING = '&nbsp;&nbsp;';

// A rule needs blank lines around it, because "text\n---" is a heading in Markdown.
const SECTION_RULE = '\n\n---\n\n';

/** Shared comparison order for all tooltips: main clock, status bar clocks, then extra zones. */
export function resolveTooltipZones(config: ClockConfig): string[] {
  const mainZone = effectiveTimeZone(config.timeZone);
  const additionalZones = [
    ...config.statusBarTimeZones.map(zone => zone.timeZone),
    ...config.extraTimeZones,
  ];
  return [mainZone, ...resolveExtraZones(mainZone, additionalZones)];
}

/**
 * Markdown of the tooltip for the main clock or a status bar time zone.
 * Theme icons like $(globe) need `supportThemeIcons` on the MarkdownString.
 */
export function buildTooltipMarkdown(
  date: Date,
  config: ClockConfig,
  tooltipZones: readonly string[],
  zone?: Pick<ResolvedZone, 'timeZone' | 'firstDay'>,
): string {
  const tooltipConfig = zone === undefined ? config : { ...config, timeZone: zone.timeZone };
  const sections = [header(date, tooltipConfig)];
  if (tooltipConfig.tooltipCalendar) {
    const firstDay = zone?.firstDay ?? resolveWeekStart(config.weekStart, config.locale);
    sections.push(calendar(date, tooltipConfig, firstDay));
  }
  const zones = zoneTable(date, tooltipConfig, tooltipZones);
  if (zones !== undefined) {
    sections.push(zones);
  }
  const hints = zone === undefined ? CLICK_HINTS : ZONE_CLICK_HINTS;
  const hint = hints[config.clickAction];
  if (hint !== undefined) {
    sections.push(`_${hint}_`);
  }
  return sections.join(SECTION_RULE);
}

/**
 * Escapes Markdown characters with a backslash, including table separators and theme icons.
 */
export function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_{}[\]()#+\-.!|<>~$]/g, '\\$&');
}

function header(date: Date, config: ClockConfig): string {
  const timeZone = resolveTimeZone(config.timeZone);
  const offset = formatUtcOffset(zoneOffsetMinutes(date, timeZone));
  const longDate = formatLongDate(date, config.locale, config.timeZone);
  const details = `Week ${isoWeek(date, timeZone)} · ${effectiveTimeZone(config.timeZone)} (${offset})`;
  // Hover HTML has no font size: h4 has the size of the text, so a color makes the date stand out.
  const title = colored(escapeMarkdown(longDate), headerColor(config));
  return `#### ${title}\n\n${escapeMarkdown(details)}`;
}

function calendar(date: Date, config: ClockConfig, firstDay: number): string {
  // "Today" and the month come from the time zone of the clock, not from the system.
  const today = zonedParts(date, resolveTimeZone(config.timeZone));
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

function zoneTable(
  date: Date,
  config: ClockConfig,
  tooltipZones: readonly string[],
): string | undefined {
  const clockZone = effectiveTimeZone(config.timeZone);
  const zones = tooltipZones.filter(zone => zone !== clockZone);
  if (zones.length === 0) {
    return undefined;
  }
  const clockOffset = zoneOffsetMinutes(date, clockZone);
  const rows = zones.map(zone => {
    const time = formatZoneTime(date, { ...config, timeZone: zone });
    const difference = formatOffsetDifference(zoneOffsetMinutes(date, zone) - clockOffset);
    return `<tr><td>${CELL_PADDING}$(globe) ${escapeHtml(zoneLabel(zone))}</td><td>${CELL_PADDING}${escapeHtml(time)}</td><td align="right">${CELL_PADDING}${escapeHtml(difference)}${CELL_PADDING}</td></tr>`;
  });
  return [
    // Use the hover's paragraph margin above the table, like the calendar title.
    '<p></p>',
    '',
    // VS Code preserves the width attribute on tables in Markdown tooltips.
    '<table width="100%">',
    `<thead><tr><th align="left">${CELL_PADDING}Time zone</th><th align="left">${CELL_PADDING}Time</th><th align="right">${CELL_PADDING}Difference${CELL_PADDING}</th></tr></thead>`,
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
