// These types mirror the settings schema in manifest/settings.json; keep both in sync.

export type FormatPreset = 'time' | 'datetime' | 'iso' | 'rfc3339';

export type HourCycle = 'auto' | '12h' | '24h';

export type WeekStart = 'default' | 'monday';

export type Alignment = 'left' | 'right';

export type ClickAction = 'copy' | 'insert' | 'none';

export type IconMode = 'none' | 'default' | 'custom';

export type IconPosition = 'before' | 'after';

/** A time zone of the status bar; empty label and format mean the defaults. */
export type StatusBarZone = {
  /** IANA time zone. */
  timeZone: string;
  /** Text before the time; empty means the city of the IANA name. */
  label: string;
  /** Preset or pattern; empty means the `time` preset. */
  format: string;
  /** Hex color or theme color id; empty means the color of the clock. */
  color: string;
  /** First day of the tooltip calendar; `default` follows the territory of the time zone. */
  weekStart: 'default' | 'mon';
};

export type ClockConfig = {
  /** A preset or a custom pattern. */
  format: string;
  /** Hex color or theme color id; empty means the theme default. */
  color: string;
  /** BCP 47 locale tag; empty means the default locale of Intl. */
  locale: string;
  /** IANA time zone of the clock; empty means the time zone of the system. */
  timeZone: string;
  /** Additional IANA time zones for the tooltip comparison tables. */
  extraTimeZones: string[];
  /** Time zones which the status bar shows after the clock. */
  statusBarTimeZones: StatusBarZone[];
  /** Text before every zone in the status bar, for example `|`; empty means none. */
  statusBarTimeZoneSeparator: string;
  /** Hex color or theme color id of every separator; empty means the color of the zone. */
  statusBarTimeZoneSeparatorColor: string;
  /** Shows the calendar of the month in the tooltip. */
  tooltipCalendar: boolean;
  /** First day of the week in the calendar; `default` follows the locale. */
  weekStart: WeekStart;
  /** Color of today in the calendar; empty means the color of the clock, then red. */
  tooltipTodayColor: string;
  /** Color of the date in the tooltip header. An empty value uses the clock color, then theme red. */
  tooltipHeaderColor: string;
  /** Forces 12 or 24 hours in the presets; `auto` follows the locale. */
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
