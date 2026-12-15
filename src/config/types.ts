// These types mirror the settings schema in manifest/settings.json; keep both in sync.

export type FormatPreset = 'time' | 'datetime' | 'iso' | 'rfc3339';

export type HourCycle = 'auto' | '12h' | '24h';

export type WeekStart = 'default' | 'monday';

export type Alignment = 'left' | 'right';

export type ClickAction = 'copy' | 'insert' | 'none';

export type IconMode = 'none' | 'default' | 'custom';

export type IconPosition = 'before' | 'after';

/** An entry of ownClock.timeZones; empty label and format mean the defaults. */
export type TimeZoneEntry = {
  /** IANA time zone. */
  timeZone: string;
  /** Text before the time; empty means the city of the IANA name. */
  label: string;
  /** Shows the label in the status bar. Screen readers always get it. */
  showLabel: boolean;
  /** Preset or pattern; empty means the `time` preset. */
  format: string;
  /** Empty inherits the global copy format. */
  copyFormat: string;
  /**
   * Hex color, CSS color name or theme color ID. Empty uses the theme default. Also the default
   * color of the date in the tooltip header of this zone.
   */
  color: string;
  /** The same for light themes. Empty keeps only a theme color ID, a fixed color is not used. */
  colorLight: string;
  /** First day of the tooltip calendar; `default` follows the territory of the time zone. */
  weekStart: 'default' | 'mon';
  /** Controls status bar visibility. Tooltip comparisons include hidden zones. */
  showInStatusBar: boolean;
};

export type ClockConfig = {
  /** Local work hours `HH:mm-HH:mm` of every zone in the tooltip table; empty disables them. */
  workHours: string;
  /** A preset or a custom pattern. */
  format: string;
  /** Hex color, CSS color name or theme color ID. Empty uses the theme default. */
  color: string;
  /** The same for light themes. Empty keeps only a theme color ID, a fixed color is not used. */
  colorLight: string;
  /** BCP 47 locale tag; empty means the default locale of Intl. */
  locale: string;
  /** IANA time zone of the clock; empty means the time zone of the system. */
  timeZone: string;
  /** Time zones of the tooltip tables, in order; some of them also in the status bar. */
  timeZones: TimeZoneEntry[];
  /** Text before every zone in the status bar, for example `|`; empty means none. */
  statusBarTimeZoneSeparator: string;
  /** Hex color, CSS color name or theme color ID. Empty uses ownClock.dimmed. */
  statusBarTimeZoneSeparatorColor: string;
  /** The same for light themes. */
  statusBarTimeZoneSeparatorColorLight: string;
  /** Shows the calendar of the month in the tooltip. */
  tooltipCalendar: boolean;
  /** First day of the week in the calendar; `default` follows the locale. */
  weekStart: WeekStart;
  /** Color of today in the calendar; empty means red of the palette. */
  tooltipTodayColor: string;
  /** The same for light themes. */
  tooltipTodayColorLight: string;
  /**
   * Color of the date in the header of all tooltips. Empty means the color of the zone, then cyan,
   * or red in light themes.
   */
  tooltipHeaderColor: string;
  /** The same for light themes. */
  tooltipHeaderColorLight: string;
  /** Hour cycle for localized times. `auto` follows the locale. */
  hourCycle: HourCycle;
  /** Icon next to the text: none, the built-in clock or `customIcon`. */
  icon: IconMode;
  /** Icon id, with or without `$(...)`; used only when `icon` is `custom`. */
  customIcon: string;
  /** Side of the text on which the icon is shown. */
  iconPosition: IconPosition;
  /** Side of the status bar. */
  alignment: Alignment;
  /** What a click on the clock does. */
  clickAction: ClickAction;
  /** Preset or pattern of the copy command; empty means the format of the clock. */
  copyFormat: string;
  /** A lower value puts the clock closer to the outer edge, on both sides. */
  priority: number;
  /** Presets or patterns offered by the insert command, after the format of the clock. */
  insertFormats: string[];
};
