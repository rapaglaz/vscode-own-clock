# Own Clock

Date and time in the VS Code status bar on desktop, vscode.dev and github.dev.

| Clock                                                       | With icon                                                             | With time zones                                                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| ![The clock in the status bar](images/screenshot-clock.png) | ![The clock with the built-in icon](images/screenshot-clock-icon.png) | ![The clock with Tokyo and New York in the status bar, each zone in its own color](images/screenshot-time-zones.png) |

## Features

- Formats based on `Intl.DateTimeFormat`, so names and separators follow your locale.
- Custom text color: a hex color, a CSS color name or a theme color id.
- Optional icon before or after the text: the built-in clock or any codicon.
- 12 or 24 hours, independent of the locale.
- Left or right side of the status bar.
- A click on the clock copies the date and time to the clipboard, or opens the insert list. The copy can use another format than the clock.
- The preset `rfc3339` gives a date and time with the offset from UTC, for logs, bug reports and JSON.
- A command inserts the date and time at every cursor, in a format of your choice.
- The tooltip shows the full date, the ISO week, a calendar of the month and the extra time zones.
- A choice of IANA time zones for the clock, with additional zones in the tooltip and status bar.
- A command hides and shows the clock, for example for presentations and screen recordings.

## Settings

| Setting                                    | Default                                                                        | Description                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ownClock.format`                          | `time`                                                                         | `time`, `datetime`, `iso`, `rfc3339` or a custom pattern, see [Format](#format).                                                                                   |
| `ownClock.locale`                          | _(empty)_                                                                      | Locale for names and localized presets, for example `de-DE`. Empty or an invalid tag uses the default locale of `Intl`.                                            |
| `ownClock.timeZone`                        | _(empty)_                                                                      | IANA time zone of the clock, for example `America/New_York`. Empty or an unknown name uses the time zone of the system.                                            |
| `ownClock.extraTimeZones`                  | `[]`                                                                           | More IANA time zones for the tooltip, see [Time zones](#time-zones).                                                                                               |
| `ownClock.statusBarTimeZones`              | `[]`                                                                           | Time zones in the status bar after the clock, see [Time zones](#time-zones).                                                                                       |
| `ownClock.statusBarTimeZoneSeparator`      | _(empty)_                                                                      | Text before every time zone in the status bar, for example `\|` or `$(dash)`.                                                                                      |
| `ownClock.statusBarTimeZoneSeparatorColor` | _(empty)_                                                                      | Color of every separator: hex color, CSS color name or theme color id. Empty uses the color of the zone.                                                           |
| `ownClock.tooltipCalendar`                 | `true`                                                                         | Show the calendar of the month in the tooltip, see [Tooltip](#tooltip).                                                                                            |
| `ownClock.weekStart`                       | `default`                                                                      | `default` or `monday`: first day of the week in the calendar. `default` follows the locale.                                                                        |
| `ownClock.tooltipTodayColor`               | _(empty)_                                                                      | Color of today in the calendar of the tooltip: hex color, CSS color name or theme color id. Empty uses the color of the clock, or red.                             |
| `ownClock.tooltipHeaderColor`              | _(empty)_                                                                      | Color of the date in the header of the tooltip: hex color, CSS color name or theme color id. Empty uses the color of the clock, or red.                            |
| `ownClock.hourCycle`                       | `auto`                                                                         | `auto`, `12h` or `24h`. Forces the hours in the presets `time` and `datetime`, independent of the locale.                                                          |
| `ownClock.color`                           | _(empty)_                                                                      | Hex color (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`), CSS color name such as `orange`, or theme color id, for example `statusBar.foreground`. Empty uses the theme. |
| `ownClock.icon`                            | `none`                                                                         | `none`, `default` or `custom`: icon next to the text, see [Icon](#icon).                                                                                           |
| `ownClock.customIcon`                      | _(empty)_                                                                      | Icon id of a codicon, for example `watch` or `$(watch)`. Used only with `"ownClock.icon": "custom"`.                                                               |
| `ownClock.iconPosition`                    | `before`                                                                       | `before` or `after`: side of the text for the icon.                                                                                                                |
| `ownClock.alignment`                       | `right`                                                                        | `left` or `right`: side of the status bar.                                                                                                                         |
| `ownClock.priority`                        | `-10000`                                                                       | Position on the side of the status bar. A lower value puts the clock closer to the outer edge, on both sides.                                                      |
| `ownClock.clickAction`                     | `copy`                                                                         | `copy`, `insert` or `none`: action for a click on the clock. `insert` opens the list of [Insert date and time](#insert-date-and-time).                             |
| `ownClock.copyFormat`                      | _(empty)_                                                                      | Format of the copy command, see [Copy date and time](#copy-date-and-time). Empty uses the format of the clock.                                                     |
| `ownClock.insertFormats`                   | `["iso", "rfc3339", "datetime", "YYYY-MM-DD", "YYYY-MM-DD HH:mm:ss", "HH:mm"]` | Formats for the insert command, see [Insert date and time](#insert-date-and-time).                                                                                 |
| `ownClock.insertInContextMenu`             | `false`                                                                        | Show the insert command in the context menu of the editor.                                                                                                         |

Example `settings.json`:

```json
{
  "ownClock.format": "ddd DD.MM. HH:mm",
  "ownClock.locale": "de-DE",
  "ownClock.color": "#9cdcfe"
}
```

## Format

Presets:

| Preset     | Example (`en-US`)           | Description                                                                                                   |
| ---------- | --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `time`     | `10:41 PM`                  | Hours and minutes in the style of the locale                                                                  |
| `datetime` | `Sat, Dec 12, 10:41 PM`     | Weekday, date and time in the style of the locale                                                             |
| `iso`      | `2026-12-12 22:41`          | Same for all locales                                                                                          |
| `rfc3339`  | `2026-12-12T22:41:07+01:00` | [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339) with seconds and the offset from UTC, same for all locales |

Dates always use the Gregorian calendar, even when the locale specifies another calendar. The `time` and `datetime` presets use `ownClock.locale`, with the default locale of `Intl` when the setting is empty or invalid. Set `"ownClock.hourCycle": "24h"` to force 24-hour time in these presets. The `iso` and `rfc3339` presets use fixed formats with 24-hour time. In custom patterns, use `HH` or `H` for 24-hour time and `hh` or `h` for 12-hour time.

Any other value is a pattern. Tokens:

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

- Names come from `Intl.DateTimeFormat` and follow `ownClock.locale`. Numeric pattern tokens use ASCII digits.
- Text in `[brackets]` stays as it is. Use brackets for letters which are also tokens, for example `[Uhr]`, or `[Z]` for the letter Z.
- `Z` gives the offset of `ownClock.timeZone`, also `+00:00` for UTC.
- When the pattern has a day token, month names use the form for a date. For example in Polish `D MMMM` gives `12 grudnia`, but `MMMM YYYY` gives `grudzień 2026`.
- `X` and `x` count seconds and milliseconds since 1970-01-01 00:00:00 UTC, independent of the time zone. Use `[X]` and `[x]` for literal letters.
- The status bar updates once per second for `ss`, `s`, `X`, `x` and the `rfc3339` preset. Other formats update on the minute. Copy and insert use the milliseconds at the time of the command for `x`.

Examples:

| Pattern               | Output (`de-DE`)          |
| --------------------- | ------------------------- |
| `ddd DD.MM. HH:mm`    | `Sa 12.12. 22:41`         |
| `[KW] W, HH:mm:ss`    | `KW 50, 22:41:07`         |
| `D. MMMM, H:mm [Uhr]` | `12. Dezember, 22:41 Uhr` |

## Icon

`ownClock.icon` adds an icon next to the text of the clock:

- `none`: no icon. This is the default.
- `default`: the built-in clock icon, `clock-3` from [Lucide](https://lucide.dev).
- `custom`: the value of `ownClock.customIcon`.

`ownClock.customIcon` accepts the id of a [codicon](https://code.visualstudio.com/api/references/icons-in-labels#icon-listing) or of an icon of another extension, with or without `$(...)`, for example `watch` or `$(calendar)`. The modifier `~spin` is possible, for example `sync~spin`. An empty value or a malformed icon id shows the built-in icon.

The built-in icon and codicons have the color of the clock, see `ownClock.color`. `ownClock.iconPosition` puts the icon `before` or `after` the text. The copy command, the insert command and screen readers do not use the icon.

```json
{
  "ownClock.icon": "custom",
  "ownClock.customIcon": "watch",
  "ownClock.iconPosition": "after"
}
```

Text, emoji and icons of Nerd Fonts or Font Awesome are not possible as icon. The status bar uses the font of the system, so it has no glyphs for the Private Use Area, and emoji keep their own colors. The settings show an error for such a value.

## Tooltip

The tooltip of the clock has these sections:

- The full date, the ISO week and the time zone with its offset from UTC. The date has the color of `ownClock.tooltipHeaderColor`, by default the color of the clock, or red. Set `editorHoverWidget.foreground` for the normal text color.
- The calendar of the month. Today has a color: `ownClock.tooltipTodayColor`, else the color of the clock, else the red of the theme. Set `"ownClock.tooltipCalendar": false` to hide it.
- The main clock's calendar follows `ownClock.weekStart`. With `default` it uses the first day of the locale, for example Sunday for `en-US` and Monday for `de-DE`, with Monday when the locale has no week data. With `monday` weeks always start on Monday.
- A comparison table of the other configured time zones, see [Time zones](#time-zones).
- The action of a click, see `ownClock.clickAction`.

Names of months and weekdays follow `ownClock.locale`. The month and today follow `ownClock.timeZone`.

## Time zones

`ownClock.timeZone` sets the time zone of the clock. It applies to the status bar, the tooltip, the copy command and the insert command. The Settings dropdown lists the available options, including **System time zone** and names such as `Europe/Berlin` and `America/New_York`. When editing `settings.json`, use the spelling shown in Settings. Use `UTC` for Coordinated Universal Time.

`ownClock.extraTimeZones` adds zones to the comparison tables. Use the dropdown under **Extra Time Zones** in Settings. The main clock and every clock in `ownClock.statusBarTimeZones` are included automatically.

```json
{
  "ownClock.extraTimeZones": ["America/New_York", "Asia/Tokyo"]
}
```

| Time zone | Time      | Difference |
| --------- | --------- | ---------: |
| New York  | Sat 16:41 |       -6 h |
| Tokyo     | Sun 06:41 |       +8 h |

Each table shows the other configured zones once, starting with the main clock's zone if it differs from the hovered clock's zone, then the status bar zones and any additional zones. If several names resolve to the same zone, the table uses the last part of the first name in that order. Each clock's tooltip header keeps its own configured IANA name. Time differences are relative to the hovered clock and account for daylight saving time in both zones.

`ownClock.statusBarTimeZones` shows time zones in the status bar, right after the clock. Edit it in `settings.json`, where IntelliSense suggests time zone names. An entry is an IANA name or an object with `timeZone` and optional `label`, `format`, `color` and `weekStart`.

```json
{
  "ownClock.statusBarTimeZones": [
    "Europe/London",
    {
      "timeZone": "Asia/Tokyo",
      "label": "TYO",
      "format": "ddd HH:mm",
      "color": "#4fc1ff",
      "weekStart": "mon"
    }
  ],
  "ownClock.statusBarTimeZoneSeparator": "|"
}
```

With a clock in `Europe/Berlin` this gives `22:41 | London 21:41 | TYO Sun 06:41`, with TYO in blue.

- Each zone has its own status bar item. VS Code adds its standard gap between the clock and the zones.
- The label defaults to the last part of the IANA name, the format to the preset `time`. A format is a preset or a pattern, the same as in `ownClock.format`.
- `color` is a hex color, a CSS color name or a theme color id, the same as `ownClock.color`. Empty or an invalid hex value uses the color of the clock.
- `ownClock.statusBarTimeZoneSeparator` is text before every zone, for example `·`, `|` or the icon `$(dash)`. Each separator is its own status bar item, so VS Code adds the standard gap on both sides. An empty value uses only the standard gap between items.
- `ownClock.statusBarTimeZoneSeparatorColor` gives all separators one color, for example `statusBar.foreground`, the same syntax as `ownClock.color`. Empty or an invalid hex value uses the color of the zone after the separator.
- Each zone's tooltip shows its local date, time zone and UTC offset. The calendar highlights the local day, and the comparison table shows differences relative to that zone.
- Set a zone's `weekStart` to `mon` for Monday. An empty value, `default`, or an omitted field uses the first day of the zone's territory, for example Sunday for `America/New_York`. Zones without a territory, such as `UTC`, use Monday.
- `ownClock.locale`, `ownClock.hourCycle` and `ownClock.clickAction` apply to all zones. Clicking a zone uses its time zone for copying, insert previews and inserted text. Copy uses `ownClock.copyFormat` or, when empty, `ownClock.format`. The zone’s own format controls only its display. **Own Clock: Toggle Clock** hides all clocks together. Screen readers read the label and time of each zone, without the separator.
- Unknown names are left out. The time zone of the clock stays, so that it can show a label, for example `{ "timeZone": "Europe/Berlin", "label": "BER" }`.
- Clocks with seconds in their format update every second. The other clocks and all tooltips update every minute.

## Commands

| Command                         | ID                |
| ------------------------------- | ----------------- |
| Own Clock: Copy Date and Time   | `ownClock.copy`   |
| Own Clock: Insert Date and Time | `ownClock.insert` |
| Own Clock: Toggle Clock         | `ownClock.toggle` |

## Copy date and time

**Own Clock: Copy Date and Time** and a click with `"ownClock.clickAction": "copy"` copy the date and time in the format of `ownClock.copyFormat`. An empty value uses the format of the clock. For example, the clock shows the time and the copy has the full date with the offset from UTC:

```json
{
  "ownClock.format": "HH:mm",
  "ownClock.copyFormat": "rfc3339"
}
```

To copy another format with a key, give the format as an argument in `keybindings.json`:

```json
{
  "key": "ctrl+alt+c",
  "command": "ownClock.copy",
  "args": { "format": "YYYY-MM-DD" }
}
```

Both `ownClock.copy` and `ownClock.insert` accept an optional `timeZone` argument in `keybindings.json`. Omit it or supply an invalid name to use the main clock’s time zone. With only `timeZone`, copy keeps the configured copy format and insert opens the format picker in that zone.

```json
{
  "key": "ctrl+alt+t",
  "command": "ownClock.copy",
  "args": { "timeZone": "Asia/Tokyo", "format": "rfc3339" }
}
```

## Hide the clock

**Own Clock: Toggle Clock** hides the clock and shows it again. The state is saved, so a hidden clock stays hidden after a restart of VS Code. Other open windows take the state at their next start. While the clock is hidden, the context key `ownClock.hidden` is `true`, for use in the `when` clause of a keybinding.

## Insert date and time

**Own Clock: Insert Date and Time** shows a preview of each format, with the format below it. The clock's format appears first, under **Clock**. The **Formats** section shows the entries from `ownClock.insertFormats` after trimming whitespace and removing empty entries, duplicates and the clock's format. The selected format is inserted at every cursor and replaces selected text. Locale and `ownClock.hourCycle` apply the same way as for the clock.

The last entry, **Custom format…**, opens an input for a preset or a pattern, see [Format](#format). The preview below the input changes while you type. The next time, the input starts with the last custom format.

With `"ownClock.insertInContextMenu": true` the command is also in the context menu of the editor, below Cut, Copy and Paste.

To insert a fixed format without the list, give the format as an argument in `keybindings.json`:

```json
{
  "key": "ctrl+alt+d",
  "command": "ownClock.insert",
  "args": { "format": "YYYY-MM-DD" },
  "when": "editorTextFocus && !editorReadonly"
}
```

## Limits

The status bar API of VS Code has no font family, weight or size. The clock always uses the font of the status bar.

## Accessibility

For the main clock, screen readers read the full date and the time to the minute in the selected locale, time zone and hour cycle, for example "Saturday, December 12, 2026 at 10:41 PM". For each additional status bar clock, they read the zone label and the time in that clock's configured format. Screen readers skip the separators.

## License

[MIT](LICENSE)

The built-in clock icon comes from [Lucide](https://lucide.dev) under the ISC License, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
