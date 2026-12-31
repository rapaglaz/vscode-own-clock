# Own Clock

Date and time in the VS Code status bar on desktop, vscode.dev and github.dev.

![Own Clock in a dark and a light theme: the status bar with Berlin, New York and London, and the tooltip with the calendar of the month, the time zone comparison, dots for work hours and the shared work hours](images/readme-hero.png)

## Getting started

Own Clock requires VS Code 1.139.0 or later. By default, the clock appears on the right of the status bar. It shows the system time in the default locale. Hover over the clock to see the date and calendar. Click it to copy the displayed time.

Open **Preferences: Open User Settings (JSON)** from the Command Palette. Add these settings to display the weekday, date and time in German.

```json
{
  "ownClock.format": "ddd DD.MM. HH:mm",
  "ownClock.locale": "de-DE",
  "ownClock.color": "ownClock.cyan"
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
      "color": "ownClock.cyan",
      "weekStart": "mon",
      "showInStatusBar": true
    },
    { "timeZone": "America/New_York", "showInStatusBar": false }
  ]
}
```

At 22:41 in Berlin on 12 December 2026, the status bar reads `22:41 | London 21:41 | TYO Sun 06:41`. New York appears only in the [comparison table](#time-zone-comparison).

Own Clock skips unknown names. The known zones come from the time zone data of VS Code or the browser, so an older version can lack a new IANA zone. Add Time Zone lists only the zones that the current version knows. Each zone appears once. The main clock takes precedence. If several additional entries resolve to the same zone, Own Clock uses the first one, even if it is tooltip-only. For example, `US/Eastern` and `America/New_York` count as one zone.

### Time zone options

| Field             | Default                    | Purpose                                                                                 |
| ----------------- | -------------------------- | --------------------------------------------------------------------------------------- |
| `timeZone`        | Required                   | IANA name, for example `Asia/Tokyo`.                                                    |
| `label`           | Last part of the zone name | Text before the time in the status bar. Underscores in the default label become spaces. |
| `showLabel`       | `true`                     | Set to `false` to show only the time in the status bar.                                 |
| `format`          | `time`                     | [Preset or pattern](#date-and-time-formats) for this status bar clock.                  |
| `copyFormat`      | `ownClock.copyFormat`      | [Preset or pattern](#copy-date-and-time) for copying from the status bar or tooltip.    |
| `color`           | Status bar text color      | [Color](#colors) of the label and time, and of the date in the zone's tooltip.          |
| `colorLight`      | _(empty)_                  | [Color](#colors) that replaces `color` in light themes.                                 |
| `weekStart`       | `default`                  | Use the zone's territory for the calendar or set `mon` or `monday` for Monday.          |
| `showInStatusBar` | `true`                     | Set to `false` to keep the zone in comparisons only.                                    |

Empty strings for the label, display format, copy format, colors and week start use their defaults. All clocks share the locale, hour cycle and click action. Clicking a zone uses its local time for copying, insert previews and inserted text. Its display format does not override the copy or insert settings.

### Adding and removing time zones

Run either command from the Command Palette.

- **Own Clock: Add Time Zone** lists unused zones with local times and UTC offsets. Choose a zone and where to show it. Enter a label, choose the display and copy formats, choose the color and select the first day of the week. Press Escape at any step to cancel. The command appends an object with all nine fields and opens the settings file. VS Code reveals the setting when supported. When `ownClock.timeZone` is empty, the list includes the system zone. Its status bar item stays hidden while the clock shows the same zone, for example until you travel.
- **Own Clock: Remove Time Zone** removes the selected entry. Each zone is shown once and the first entry wins, so removing it makes a later entry for the same zone take effect.

To edit or reorder entries, open `settings.json`. Press Ctrl+Space inside the array to insert **Time zone with all options** or **Tooltip-only time zone**. Press Ctrl+Space inside the quotes of `timeZone` to browse zone names.

The clock and both commands use the most specific explicit `ownClock.timeZones` list for the active editor. VS Code checks workspace folder, workspace and user settings in that order. While no text editor is active, the folder of the last one applies. If the list is unset at every scope, Add writes to user settings.

### Status bar separators

By default, `|` stands before each additional clock in the status bar. Set `ownClock.statusBarTimeZoneSeparator` to other text such as `·`, or to an icon such as `$(dash)`. Each separator is a separate status bar item. VS Code leaves its standard gap on both sides. An empty string removes the separators and leaves only the gap between clocks.

Separators are dimmed by default, so that the times stand out. High contrast themes use the full text color. Set `ownClock.statusBarTimeZoneSeparatorColor` to change the [color](#colors) of all separators, for example to `statusBar.foreground` for the full text color.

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

With at least one additional zone, a line below the comparison table shows when all zones are at work at the same time:

```text
Shared work hours: 15:00-17:00 (2 h)
```

This is the result for `09:00-17:00` in Berlin, London and New York in December, in the tooltip of Berlin. The line follows these rules:

- It counts the main clock and all entries of `ownClock.timeZones`, also the zones that appear only in the tooltip.
- It shows the local time of the hovered clock and considers daylight saving time, weekends and overnight shifts of every zone.
- It shows the current range or the next one. The weekday appears when the range starts on a later day, for example `Wed 15:00-17:00 (2 h)`.
- It shows `none` without shared hours today and in the next six days. This is common for distant zones, for example Berlin and Tokyo in winter.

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

Own Clock has a palette with a dark and a light variant of every color. VS Code selects the variant for the current theme:

```json
{
  "ownClock.color": "ownClock.cyan",
  "ownClock.tooltipTodayColor": "ownClock.red"
}
```

| Color             | Dark themes                                  | Light themes                                  |
| ----------------- | -------------------------------------------- | --------------------------------------------- |
| `ownClock.red`    | ![](images/colors/red-dark.png) `#D36C6C`    | ![](images/colors/red-light.png) `#BB3E3E`    |
| `ownClock.orange` | ![](images/colors/orange-dark.png) `#D08770` | ![](images/colors/orange-light.png) `#A75238` |
| `ownClock.yellow` | ![](images/colors/yellow-dark.png) `#C4A05A` | ![](images/colors/yellow-light.png) `#896B31` |
| `ownClock.green`  | ![](images/colors/green-dark.png) `#67AE94`  | ![](images/colors/green-light.png) `#3E7461`  |
| `ownClock.cyan`   | ![](images/colors/cyan-dark.png) `#7EC8CA`   | ![](images/colors/cyan-light.png) `#2A6466`   |
| `ownClock.blue`   | ![](images/colors/blue-dark.png) `#86ACD4`   | ![](images/colors/blue-light.png) `#386A9F`   |
| `ownClock.purple` | ![](images/colors/purple-dark.png) `#ADA1D6` | ![](images/colors/purple-light.png) `#6D58B6` |
| `ownClock.pink`   | ![](images/colors/pink-dark.png) `#D29FC8`   | ![](images/colors/pink-light.png) `#9C498C`   |

The palette is made for status bars with a dark or light neutral background. On a strongly colored status bar, for example a blue one, the contrast is low. Leave the color empty there or use your own color.

Every color setting also accepts a hex color (`#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa`), a CSS color name such as `orange`, or a theme color ID such as `statusBar.foreground`.

A hex color or a CSS color name has no light variant, so light themes do not use it. Set a separate color for light themes in the setting with the suffix `Light`, or in `colorLight` of a time zone:

| `ownClock.color` | `ownClock.colorLight` | Dark themes  | Light themes  |
| ---------------- | --------------------- | ------------ | ------------- |
| `#c6fff5`        | _(empty)_             | `#c6fff5`    | Default       |
| `#c6fff5`        | `#115e59`             | `#c6fff5`    | `#115e59`     |
| `ownClock.cyan`  | _(empty)_             | Dark variant | Light variant |
| _(empty)_        | `#115e59`             | Default      | `#115e59`     |

The same rule applies to every color. High contrast themes belong to their dark or light type.

Each setting works on its own, with one exception. For example, time zones and the tooltip do not take the color of the clock. The exception is the tooltip of an additional time zone: the date in its header has the `color` of the zone, unless `ownClock.tooltipHeaderColor` is set. A missing, empty or invalid value uses the default:

| Setting                                    | Default                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `ownClock.color`                           | Status bar text color of the theme                                                          |
| `color` of a time zone                     | Status bar text color of the theme                                                          |
| `ownClock.statusBarTimeZoneSeparatorColor` | Dimmed text color                                                                           |
| `ownClock.tooltipHeaderColor`              | `color` of the hovered time zone, otherwise `ownClock.cyan`, in light themes `ownClock.red` |
| `ownClock.tooltipTodayColor`               | `ownClock.red`                                                                              |

To change a palette color, use `workbench.colorCustomizations`. A theme name in brackets limits the change to this theme:

```json
{
  "workbench.colorCustomizations": {
    "ownClock.cyan": "#4fc1ff",
    "[Light Modern]": { "ownClock.cyan": "#115e59" }
  }
}
```

Both screenshots use the same palette colors: `ownClock.cyan` for the clock, `ownClock.pink` for Tokyo and `ownClock.purple` for London. The light example also uses the custom [icon](#icons) `watch`.

| Dark theme                                                                              | Light theme                                                                              |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| ![Clocks with light colors on a dark status bar](images/screenshot-status-bar-dark.png) | ![Clocks with dark colors on a light status bar](images/screenshot-status-bar-light.png) |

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

The calendar shows the month and highlights the current day in the hovered clock's time zone. Today is bold, with its own color and a subtle background from the theme. High contrast themes may have no background. Month and weekday names follow `ownClock.locale`. Set `ownClock.tooltipCalendar` to `false` to hide the calendar.

- The main clock uses the locale's first day of the week. Set `ownClock.weekStart` to `monday` to start every week on Monday.
- Additional clocks use the zone's territory by default. For example, New York starts the week on Sunday. Set the entry's `weekStart` to `mon` or `monday` for Monday. The fallback for missing week data is Monday.

Use `ownClock.tooltipHeaderColor` for the date and `ownClock.tooltipTodayColor` for today. The two [colors](#colors) are independent. By default, today is red. The color of the date is the first valid one in this order:

1. `ownClock.tooltipHeaderColor`, in all tooltips.
2. The `color` of the time zone, in the tooltip of an additional zone. It shows which clock the tooltip belongs to.
3. Cyan in dark themes and red in light themes.

In light themes, the [rules for light colors](#colors) apply first. For the normal text color, use `editorHoverWidget.foreground`.

The screenshots show the tooltip of Tokyo with `"color": "ownClock.pink"` and `"ownClock.workHours": "08:00-18:00"`.

| Dark theme                                                                                               | Light theme                                                                                               |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![Tooltip of Tokyo in a dark theme with the date in light pink](images/screenshot-tooltip-zone-dark.png) | ![Tooltip of Tokyo in a light theme with the date in dark pink](images/screenshot-tooltip-zone-light.png) |

### Time zone comparison

The table shows each distinct zone other than the hovered zone. It starts with the main clock's zone when applicable, then follows the configured list. The table is hidden when there is no other valid zone.

Click a zone name in the table to copy the current time in that zone, even if the zone appears only in the tooltip. The [copy format](#copy-date-and-time) follows the same rules as a status bar click. The links work even when `ownClock.clickAction` is `insert` or `none`.

For the [Berlin example](#additional-time-zones), the main clock's tooltip shows the following times.

| Time zone | Time      | Difference |
| --------- | --------- | ---------- |
| London    | Sat 21:41 | -1 h       |
| Tokyo     | Sun 06:41 | +8 h       |
| New York  | Sat 16:41 | -6 h       |

Differences account for daylight saving time in both zones. The table uses the first configured name for each zone, even when several aliases resolve to it. Each clock keeps its own IANA name in the header. Custom labels apply to the status bar. Enable [work hours](#work-hours) to show a dot with the status before each name and the shared work hours below the table.

## Commands

| Command                         | ID                          |
| ------------------------------- | --------------------------- |
| Own Clock: Copy Date and Time   | `ownClock.copy`             |
| Own Clock: Insert Date and Time | `ownClock.insert`           |
| Own Clock: Convert Timestamp    | `ownClock.convertTimestamp` |
| Own Clock: Add Time Zone        | `ownClock.addTimeZone`      |
| Own Clock: Remove Time Zone     | `ownClock.removeTimeZone`   |
| Own Clock: Toggle Clock         | `ownClock.toggle`           |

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

### Convert a timestamp

Select a timestamp and run **Own Clock: Convert Timestamp**. The list shows this moment in the main time zone, in all zones of `ownClock.timeZones` and in UTC, for example `2026-12-15 12:00:00 +01:00`. A zone with a custom label appears under that label. Select a row to copy it. With several selections, the first one counts.

The command accepts these values, also in quotes:

- Unix seconds (9 or 10 digits, optionally with a fraction)
- Unix milliseconds (12 or 13 digits)
- ISO 8601 date and time with `Z` or an offset, for example `2026-12-15T11:00:00Z` or `2026-12-15 12:00+01:00`. A space before the offset is accepted, so a copied row can be converted again

Without a selection, or with a value that is not accepted, the command asks for a value. An ISO 8601 value without an offset is not accepted, because its time zone is unknown.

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

| Setting                                         | Default                                                                        | Description                                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `ownClock.format`                               | `time`                                                                         | [Preset or pattern](#date-and-time-formats) for the main clock.                                                  |
| `ownClock.locale`                               | _(empty)_                                                                      | Locale tag such as `de-DE`. Empty uses the default locale.                                                       |
| `ownClock.hourCycle`                            | `auto`                                                                         | Use `auto`, `12h` or `24h` for localized times.                                                                  |
| `ownClock.timeZone`                             | _(empty)_                                                                      | Main clock's IANA zone. Empty follows the system.                                                                |
| `ownClock.timeZones`                            | `[]`                                                                           | [Additional time zones](#additional-time-zones) in display order.                                                |
| `ownClock.workHours`                            | _(empty)_                                                                      | Local [work hours](#work-hours) for all zones. Empty hides the status.                                           |
| `ownClock.statusBarTimeZoneSeparator`           | `\|`                                                                           | [Separator](#status-bar-separators) before each additional clock.                                                |
| `ownClock.statusBarTimeZoneSeparatorColor`      | _(empty)_                                                                      | [Color](#colors) of all separators.                                                                              |
| `ownClock.statusBarTimeZoneSeparatorColorLight` | _(empty)_                                                                      | [Color](#colors) that replaces `ownClock.statusBarTimeZoneSeparatorColor` in light themes.                       |
| `ownClock.color`                                | _(empty)_                                                                      | Main clock [color](#colors).                                                                                     |
| `ownClock.colorLight`                           | _(empty)_                                                                      | [Color](#colors) that replaces `ownClock.color` in light themes.                                                 |
| `ownClock.icon`                                 | `none`                                                                         | Choose `none`, `default` or `custom` for the [icon](#icons).                                                     |
| `ownClock.customIcon`                           | _(empty)_                                                                      | Registered icon ID for custom mode.                                                                              |
| `ownClock.iconPosition`                         | `before`                                                                       | Place the icon `before` or `after` the time.                                                                     |
| `ownClock.alignment`                            | `right`                                                                        | Choose the `left` or `right` side.                                                                               |
| `ownClock.priority`                             | `-10000`                                                                       | Lower values move the clock toward the outer edge.                                                               |
| `ownClock.tooltipCalendar`                      | `true`                                                                         | Show the [calendar](#calendar).                                                                                  |
| `ownClock.weekStart`                            | `default`                                                                      | First day of the main calendar. Choose `default` or `monday`.                                                    |
| `ownClock.tooltipTodayColor`                    | _(empty)_                                                                      | Highlight [color](#colors) for today. Empty uses `ownClock.red`.                                                 |
| `ownClock.tooltipTodayColorLight`               | _(empty)_                                                                      | [Color](#colors) that replaces `ownClock.tooltipTodayColor` in light themes.                                     |
| `ownClock.tooltipHeaderColor`                   | _(empty)_                                                                      | Date [color](#colors) in the header of all tooltips. Empty uses the zone's `color`, then the [default](#colors). |
| `ownClock.tooltipHeaderColorLight`              | _(empty)_                                                                      | [Color](#colors) that replaces `ownClock.tooltipHeaderColor` in light themes.                                    |
| `ownClock.clickAction`                          | `copy`                                                                         | Choose `copy`, `insert` or `none`.                                                                               |
| `ownClock.copyFormat`                           | _(empty)_                                                                      | [Copy format](#copy-date-and-time). A zone's `copyFormat` takes precedence. Empty uses the main clock's format.  |
| `ownClock.insertFormats`                        | `["iso", "rfc3339", "datetime", "YYYY-MM-DD", "YYYY-MM-DD HH:mm:ss", "HH:mm"]` | Additional [insert formats](#insert-date-and-time).                                                              |
| `ownClock.insertInContextMenu`                  | `false`                                                                        | Show Insert Date and Time in the editor context menu.                                                            |

## Accessibility and limitations

Screen readers announce the main clock's full date and time to the minute using the selected locale, zone and hour cycle. With work hours enabled, the label includes the status of every zone, including the main clock and tooltip-only zones. With at least one additional zone, it also includes the [shared work hours](#work-hours) in the main clock's local time.

For each additional status bar clock, screen readers announce the label and time in its configured format, also when `showLabel` is `false`. They skip separators.

The clock uses the status bar font. Own Clock cannot change its family, weight or size. The custom icon setting accepts icon IDs only.

## License

[MIT](LICENSE)

The built-in clock icon comes from [Lucide](https://lucide.dev) under the ISC License, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
