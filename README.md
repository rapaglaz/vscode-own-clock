# Own Clock

Date and time in the VS Code status bar on desktop, vscode.dev and github.dev.

![Own Clock in a dark and a light theme: the status bar with Berlin, Tokyo and New York, and the tooltip with the calendar of the month, the time zone comparison and dots for work hours](images/readme-hero.png)

## Getting started

Own Clock requires VS Code 1.101.0 or later. By default, the clock appears on the right of the status bar. It shows the system time in the default locale. Hover over the clock to see the date and calendar. Click it to copy the displayed time.

Open **Preferences: Open User Settings (JSON)** from the Command Palette. Add these settings to display the weekday, date and time in German.

```json
{
  "ownClock.format": "ddd DD.MM. HH:mm",
  "ownClock.locale": "de-DE",
  "ownClock.color": "#9cdcfe"
}
```

See the [settings reference](#settings-reference) for all defaults.

## Time zones

### Main clock

Set `ownClock.timeZone` to an IANA name such as `Europe/Berlin` or `UTC`. Choose **System time zone** in Settings to follow the system. An empty or unknown name also uses the system time zone.

### Additional time zones

Use `ownClock.timeZones` to list the zones in display order. A zone name adds a clock to the status bar. Use an object to specify options or to show a zone only in the tooltip.

```json
{
  "ownClock.timeZone": "Europe/Berlin",
  "ownClock.locale": "en-GB",
  "ownClock.hourCycle": "24h",
  "ownClock.timeZones": [
    "Europe/London",
    {
      "timeZone": "Asia/Tokyo",
      "label": "TYO",
      "format": "ddd HH:mm",
      "copyFormat": "rfc3339",
      "color": "#4fc1ff",
      "colorLight": "#115e59",
      "weekStart": "mon",
      "showInStatusBar": true
    },
    { "timeZone": "America/New_York", "showInStatusBar": false }
  ],
  "ownClock.statusBarTimeZoneSeparator": "|"
}
```

At 22:41 in Berlin on 12 December 2026, the status bar reads `22:41 | London 21:41 | TYO Sun 06:41`. New York appears only in the [comparison table](#time-zone-comparison).

Own Clock skips unknown names. The known zones come from the time zone data of VS Code or the browser, so an older version can lack a new IANA zone. Add Time Zone lists only the zones that the current version knows. Each zone appears once. The main clock takes precedence. If several additional entries resolve to the same zone, Own Clock uses the first one, even if it is tooltip-only. For example, `US/Eastern` and `America/New_York` count as one zone.

### Time zone options

| Field             | Default                    | Purpose                                                                                 |
| ----------------- | -------------------------- | --------------------------------------------------------------------------------------- |
| `timeZone`        | Required                   | IANA name, for example `Asia/Tokyo`.                                                    |
| `label`           | Last part of the zone name | Text before the time in the status bar. Underscores in the default label become spaces. |
| `format`          | `time`                     | [Preset or pattern](#date-and-time-formats) for this status bar clock.                  |
| `copyFormat`      | `ownClock.copyFormat`      | [Preset or pattern](#copy-date-and-time) for copying from the status bar or tooltip.    |
| `color`           | Main clock color           | [Color](#colors) of the label and time in dark themes.                                  |
| `colorLight`      | Main clock color           | Color of the label and time in light themes.                                            |
| `weekStart`       | `default`                  | Use the zone's territory for the calendar or set `mon` for Monday.                      |
| `showInStatusBar` | `true`                     | Set to `false` to keep the zone in comparisons only.                                    |

Empty strings for the label, display format, copy format, colors and week start use their defaults. All clocks share the locale, hour cycle and click action. Clicking a zone uses its local time for copying, insert previews and inserted text. Its display format does not override the copy or insert settings.

### Adding and removing time zones

Run either command from the Command Palette.

- **Own Clock: Add Time Zone** lists unused zones with local times and UTC offsets. Choose a zone and where to show it. Enter a label, choose the display and copy formats, enter the colors for dark and light themes and select the first day of the week. Press Escape at any step to cancel. The command appends an object with all eight fields and opens the settings file. VS Code reveals the setting when supported. When `ownClock.timeZone` is empty, the list includes the system zone. Its status bar item stays hidden while the clock shows the same zone, for example until you travel.
- **Own Clock: Remove Time Zone** removes the selected entry. Each zone is shown once and the first entry wins, so removing it makes a later entry for the same zone take effect.

To edit or reorder entries, open `settings.json`. Press Ctrl+Space inside the array to insert **Time zone with all options** or **Tooltip-only time zone**. Press Ctrl+Space inside the quotes of `timeZone` to browse zone names.

The clock and both commands use the most specific explicit `ownClock.timeZones` list for the active editor. VS Code checks workspace folder, workspace and user settings in that order. If the list is unset at every scope, Add writes to user settings.

### Status bar separators

Set `ownClock.statusBarTimeZoneSeparator` to text such as `|` or `·`, or to an icon such as `$(dash)`. Each separator is a separate status bar item. VS Code leaves its standard gap on both sides. An empty value leaves only the gap between clocks.

All separators use the main clock’s color by default. If the clock has no color, they use the default status bar text color. Set `ownClock.statusBarTimeZoneSeparatorColor` for dark themes and `ownClock.statusBarTimeZoneSeparatorColorLight` for light themes to override the [color](#colors) of all separators.

### Work hours

Set `ownClock.workHours` to see in the tooltip who is at work. A dot appears before the zone name in each comparison row and in the header for the hovered clock. A filled green dot means **In hours**, an empty gray dot means **Outside hours**. Hover over the dot to read the status. One range applies to all zones in their own local time. An empty string hides the status.

```json
{
  "ownClock.workHours": "09:00-17:00",
  "ownClock.timeZones": [
    "Europe/London",
    "America/New_York",
    { "timeZone": "Asia/Kathmandu", "showInStatusBar": false }
  ]
}
```

Use 24-hour `HH:mm-HH:mm` with different start and end times. **The start is included and the end is excluded.** In this example, work starts at 09:00 and ends at 17:00 in London, New York and Kathmandu.

Weekends follow the zone's territory. The fallback is Saturday and Sunday. Overnight shifts count toward the day they start. For example, a Friday shift from 22:00 to 06:00 can continue into Saturday morning.

## Date and time formats

### Presets

| Preset     | Example (`en-US`)           | Description                                                                                                   |
| ---------- | --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `time`     | `10:41 PM`                  | Hours and minutes in the style of the locale                                                                  |
| `datetime` | `Sat, Dec 12, 10:41 PM`     | Weekday, date and time in the style of the locale                                                             |
| `iso`      | `2026-12-12 22:41`          | Same for all locales                                                                                          |
| `rfc3339`  | `2026-12-12T22:41:07+01:00` | [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339) with seconds and the offset from UTC, same for all locales |

Dates use the Gregorian calendar. The `time` and `datetime` presets follow `ownClock.locale`. An empty or invalid locale uses the default locale of `Intl`. Set `ownClock.hourCycle` to `12h` or `24h` to override the locale's hour cycle. The `iso` and `rfc3339` presets always use 24-hour time.

### Pattern tokens

An empty or whitespace-only `ownClock.format` uses `time`. Any other value outside the four presets is a pattern.

| Token          | Output            | Example (`en-US`)  |
| -------------- | ----------------- | ------------------ |
| `YYYY` / `YY`  | Year              | `2026` / `26`      |
| `MMMM` / `MMM` | Month name        | `December` / `Dec` |
| `MM` / `M`     | Month             | `01` / `1`         |
| `DD` / `D`     | Day of the month  | `03` / `3`         |
| `dddd` / `ddd` | Weekday name      | `Saturday` / `Sat` |
| `HH` / `H`     | Hour, 0-23        | `05` / `5`         |
| `hh` / `h`     | Hour, 1-12        | `10` / `10`        |
| `A`            | Day period        | `PM`               |
| `mm` / `m`     | Minute            | `04` / `4`         |
| `ss` / `s`     | Second            | `09` / `9`         |
| `WW` / `W`     | ISO 8601 week     | `05` / `5`         |
| `Z`            | Offset from UTC   | `+01:00`           |
| `X`            | Unix seconds      | `1797111667`       |
| `x`            | Unix milliseconds | `1797111667123`    |

- Names follow `ownClock.locale`. Numeric tokens use ASCII digits. Choose `HH` or `H` for 24-hour time and `hh` or `h` for 12-hour time.
- Enclose literal text in brackets. For example, `[Uhr]` prints `Uhr` and `[Z]` prints `Z`.
- `Z` gives the UTC offset for the zone being formatted. UTC gives `+00:00`.
- With `D` or `DD`, month names use the grammatical form for a date. In Polish, `D MMMM` gives `12 grudnia` and `MMMM YYYY` gives `grudzień 2026`.
- `X` and `x` count seconds and milliseconds since 1 January 1970 at 00:00 UTC. They are independent of the time zone.

### Examples

| Pattern               | Output (`de-DE`)          |
| --------------------- | ------------------------- |
| `ddd DD.MM. HH:mm`    | `Sa 12.12. 22:41`         |
| `[KW] W, HH:mm:ss`    | `KW 50, 22:41:07`         |
| `D. MMMM, H:mm [Uhr]` | `12. Dezember, 22:41 Uhr` |

### Refresh frequency

Clocks using `ss`, `s`, `X`, `x` or `rfc3339` update every second. Other clocks and tooltips update every minute. Copy and insert use the current time, including milliseconds for `x`. Insert takes the time when you confirm the format.

## Appearance

### Colors

Every color has one setting for dark themes and one for light themes. The setting for light themes ends with `Light`:

```json
{
  "ownClock.color": "#c6fff5",
  "ownClock.colorLight": "#115e59",
  "ownClock.tooltipTodayColor": "#f14c4c",
  "ownClock.tooltipTodayColorLight": "#b91c1c"
}
```

The time zones in these screenshots have their own `color` and `colorLight`. The light example also uses the custom [icon](#icons) `watch`.

| Dark theme                                                                              | Light theme                                                                              |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| ![Clocks with light colors on a dark status bar](images/screenshot-status-bar-dark.png) | ![Clocks with dark colors on a light status bar](images/screenshot-status-bar-light.png) |

Use a hex color (`#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa`), a CSS color name such as `orange`, or a theme color ID such as `statusBar.foreground`. The colors change together with the theme. High contrast themes use the colors of their dark or light type.

| Dark themes                                | Light themes                                    | If empty                                    |
| ------------------------------------------ | ----------------------------------------------- | ------------------------------------------- |
| `ownClock.color`                           | `ownClock.colorLight`                           | Status bar text color of the theme          |
| `ownClock.statusBarTimeZoneSeparatorColor` | `ownClock.statusBarTimeZoneSeparatorColorLight` | Clock color, then the status bar text color |
| `ownClock.tooltipHeaderColor`              | `ownClock.tooltipHeaderColorLight`              | Clock color, then `charts.red`              |
| `ownClock.tooltipTodayColor`               | `ownClock.tooltipTodayColorLight`               | Clock color, then `charts.red`              |
| `color` of a time zone                     | `colorLight` of a time zone                     | Clock color, then the status bar text color |

The clock color is always the one for the current theme type. A color for dark themes never applies to a light theme. Before version 0.10.0, `ownClock.color` and the other colors applied to all themes. To keep a color in light themes, set it in the `Light` setting too.

### Icons

Set `ownClock.icon` to `default` for the built-in clock or `custom` for a registered icon. The default setting is `none`.

```json
{
  "ownClock.icon": "custom",
  "ownClock.customIcon": "watch",
  "ownClock.iconPosition": "after"
}
```

Use a [codicon](https://code.visualstudio.com/api/references/icons-in-labels#icon-listing) or an icon contributed by another extension. Both `watch` and `$(watch)` are valid. You can include a modifier such as `sync~spin`. An empty or malformed ID uses the built-in icon.

Icons use the main clock's color. Set `ownClock.iconPosition` to `before` or `after`. Copy, insert and screen reader labels omit the icon.

### Alignment and priority

Set `ownClock.alignment` to `left` or `right`. On either side, a lower `ownClock.priority` places the clock closer to the outer edge. Additional clocks follow the main clock in list order.

## Tooltip

Hover over a clock to see its full local date, ISO week, time zone and UTC offset.

### Calendar

The calendar shows the month and highlights the current day in the hovered clock's time zone. Month and weekday names follow `ownClock.locale`. Set `ownClock.tooltipCalendar` to `false` to hide the calendar.

- The main clock uses the locale's first day of the week. Set `ownClock.weekStart` to `monday` to start every week on Monday.
- Additional clocks use the zone's territory by default. For example, New York starts the week on Sunday. Set the entry's `weekStart` to `mon` for Monday. The fallback for missing week data is Monday.

Use `ownClock.tooltipHeaderColor` for the date and `ownClock.tooltipTodayColor` for today. For light themes, use `ownClock.tooltipHeaderColorLight` and `ownClock.tooltipTodayColorLight`. Each defaults to the main clock's configured color, then to `charts.red`. Use `editorHoverWidget.foreground` for the normal hover text color.

### Time zone comparison

The table shows each distinct zone other than the hovered zone. It starts with the main clock's zone when applicable, then follows the configured list. The table is hidden when there is no other valid zone.

Click a zone name in the table to copy the current time in that zone, even if the zone appears only in the tooltip. The [copy format](#copy-date-and-time) follows the same rules as a status bar click. The links work even when `ownClock.clickAction` is `insert` or `none`.

For the [Berlin example](#additional-time-zones), the main clock's tooltip shows the following times.

| Time zone | Time      | Difference |
| --------- | --------- | ---------- |
| London    | Sat 21:41 | -1 h       |
| Tokyo     | Sun 06:41 | +8 h       |
| New York  | Sat 16:41 | -6 h       |

Differences account for daylight saving time in both zones. The table uses the first configured name for each zone, even when several aliases resolve to it. Each clock keeps its own IANA name in the header. Custom labels apply to the status bar. Enable [work hours](#work-hours) to show a dot with the status before each name.

## Commands

| Command                         | ID                        |
| ------------------------------- | ------------------------- |
| Own Clock: Copy Date and Time   | `ownClock.copy`           |
| Own Clock: Insert Date and Time | `ownClock.insert`         |
| Own Clock: Add Time Zone        | `ownClock.addTimeZone`    |
| Own Clock: Remove Time Zone     | `ownClock.removeTimeZone` |
| Own Clock: Toggle Clock         | `ownClock.toggle`         |

See [Adding and removing time zones](#adding-and-removing-time-zones) for the two zone commands. Set `ownClock.clickAction` to `copy`, `insert` or `none` to control what happens when you click a clock.

### Copy date and time

**Own Clock: Copy Date and Time** uses the first non-empty format in this order.

1. The additional zone's `copyFormat`, when copying from that zone.
2. The global `ownClock.copyFormat`.
3. The main clock's `ownClock.format`.

In the [Berlin example](#additional-time-zones), Tokyo displays `ddd HH:mm` and copies `rfc3339`.
This example displays hours and minutes and copies a timestamp with seconds and the UTC offset.

```json
{
  "ownClock.format": "HH:mm",
  "ownClock.copyFormat": "rfc3339"
}
```

### Insert date and time

Open a writable editor and run **Own Clock: Insert Date and Time**. Choose a format to insert the current date and time at every cursor. Each selection is replaced.

- **Clock** shows the main clock's format first.
- **Formats** shows previews for `ownClock.insertFormats`. The picker trims whitespace and skips empty entries, duplicates and the clock's format.
- **Custom format…** previews a preset or pattern as you type. The input remembers the last custom format.

Set `ownClock.insertInContextMenu` to `true` to add the command to the context menu of writable editors.

### Hide and show the clock

**Own Clock: Toggle Clock** hides or shows all clocks together. The choice persists across restarts. Other open windows pick it up at their next start. Use `ownClock.hidden` in a keybinding's `when` clause to check whether the clocks are hidden.

### Keyboard shortcuts

Add these entries to `keybindings.json`. Both copy and insert accept optional `format` and `timeZone` arguments. A missing or invalid zone uses the main clock's zone. An explicit `format` takes precedence. With only `timeZone`, copy follows the same rules as a zone click and insert opens the picker. Supplying a format skips the picker.

```json
[
  {
    "key": "ctrl+alt+c",
    "command": "ownClock.copy",
    "args": { "format": "YYYY-MM-DD" }
  },
  {
    "key": "ctrl+alt+t",
    "command": "ownClock.copy",
    "args": { "timeZone": "Asia/Tokyo", "format": "rfc3339" }
  },
  {
    "key": "ctrl+alt+d",
    "command": "ownClock.insert",
    "args": { "format": "YYYY-MM-DD" },
    "when": "editorTextFocus && !editorReadonly"
  }
]
```

## Settings reference

| Setting                                         | Default                                                                        | Description                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `ownClock.format`                               | `time`                                                                         | [Preset or pattern](#date-and-time-formats) for the main clock.                                                 |
| `ownClock.locale`                               | _(empty)_                                                                      | Locale tag such as `de-DE`. Empty uses the default locale.                                                      |
| `ownClock.hourCycle`                            | `auto`                                                                         | Use `auto`, `12h` or `24h` for localized times.                                                                 |
| `ownClock.timeZone`                             | _(empty)_                                                                      | Main clock's IANA zone. Empty follows the system.                                                               |
| `ownClock.timeZones`                            | `[]`                                                                           | [Additional time zones](#additional-time-zones) in display order.                                               |
| `ownClock.workHours`                            | _(empty)_                                                                      | Local [work hours](#work-hours) for all zones. Empty hides the status.                                          |
| `ownClock.statusBarTimeZoneSeparator`           | _(empty)_                                                                      | [Separator](#status-bar-separators) before each additional clock.                                               |
| `ownClock.statusBarTimeZoneSeparatorColor`      | _(empty)_                                                                      | [Color](#colors) of all separators in dark themes.                                                              |
| `ownClock.statusBarTimeZoneSeparatorColorLight` | _(empty)_                                                                      | Color of all separators in light themes.                                                                        |
| `ownClock.color`                                | _(empty)_                                                                      | Main clock [color](#colors) in dark themes.                                                                     |
| `ownClock.colorLight`                           | _(empty)_                                                                      | Main clock color in light themes.                                                                               |
| `ownClock.icon`                                 | `none`                                                                         | Choose `none`, `default` or `custom` for the [icon](#icons).                                                    |
| `ownClock.customIcon`                           | _(empty)_                                                                      | Registered icon ID for custom mode.                                                                             |
| `ownClock.iconPosition`                         | `before`                                                                       | Place the icon `before` or `after` the time.                                                                    |
| `ownClock.alignment`                            | `right`                                                                        | Choose the `left` or `right` side.                                                                              |
| `ownClock.priority`                             | `-10000`                                                                       | Lower values move the clock toward the outer edge.                                                              |
| `ownClock.tooltipCalendar`                      | `true`                                                                         | Show the [calendar](#calendar).                                                                                 |
| `ownClock.weekStart`                            | `default`                                                                      | First day of the main calendar. Choose `default` or `monday`.                                                   |
| `ownClock.tooltipTodayColor`                    | _(empty)_                                                                      | Highlight [color](#colors) for today in dark themes.                                                            |
| `ownClock.tooltipTodayColorLight`               | _(empty)_                                                                      | Highlight color for today in light themes.                                                                      |
| `ownClock.tooltipHeaderColor`                   | _(empty)_                                                                      | Date [color](#colors) in the tooltip header in dark themes.                                                     |
| `ownClock.tooltipHeaderColorLight`              | _(empty)_                                                                      | Date color in the tooltip header in light themes.                                                               |
| `ownClock.clickAction`                          | `copy`                                                                         | Choose `copy`, `insert` or `none`.                                                                              |
| `ownClock.copyFormat`                           | _(empty)_                                                                      | [Copy format](#copy-date-and-time). A zone's `copyFormat` takes precedence. Empty uses the main clock's format. |
| `ownClock.insertFormats`                        | `["iso", "rfc3339", "datetime", "YYYY-MM-DD", "YYYY-MM-DD HH:mm:ss", "HH:mm"]` | Additional [insert formats](#insert-date-and-time).                                                             |
| `ownClock.insertInContextMenu`                  | `false`                                                                        | Show Insert Date and Time in the editor context menu.                                                           |

## Accessibility and limitations

Screen readers announce the main clock's full date and time to the minute using the selected locale, zone and hour cycle. With work hours enabled, the label includes the status of every zone, including the main clock and tooltip-only zones.

For each additional status bar clock, screen readers announce the label and time in its configured format. They skip separators.

The clock uses the status bar font. Own Clock cannot change its family, weight or size. The custom icon setting accepts icon IDs only.

## License

[MIT](LICENSE)

The built-in clock icon comes from [Lucide](https://lucide.dev) under the ISC License, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
