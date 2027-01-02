# Own Clock

Date and time in the VS Code status bar on desktop, vscode.dev and github.dev.

![Own Clock in a dark and a light theme: the status bar with Berlin, New York and London, and the tooltip with the calendar of the month, the time zone comparison, dots for work hours and the work hours overlap](images/readme-hero.png)

- Additional time zones in the status bar or only in the tooltip
- Tooltip with a calendar, the ISO week, the UTC offset and a comparison of all time zones
- Work hours for every zone and the hours that all zones share
- Presets and custom patterns with names in the language of your locale
- Commands to copy or insert the date and time and to convert a timestamp
- Color palette for dark and light themes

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

The README covers the most common settings. The details are on these pages:

- [Time zones](docs/time-zones.md): options, separators, rules for work hours
- [Appearance](docs/appearance.md): colors in light themes, icons, position, tooltip
- [Commands](docs/commands.md): copy, insert, convert, keyboard shortcuts
- [Settings reference](docs/settings.md): all settings with their defaults

## Time zones

Set `ownClock.timeZone` to an IANA name such as `Europe/Berlin` or `UTC`. Choose **System time zone** in Settings to follow the system. An empty or unknown name also uses the system time zone.

Use `ownClock.timeZones` to list additional zones in display order. A zone name adds a clock to the status bar. Use an object to specify options or to show a zone only in the tooltip.

```json
{
  "ownClock.timeZone": "Europe/Berlin",
  "ownClock.timeZones": [
    "Europe/London",
    { "timeZone": "Asia/Tokyo", "label": "TYO", "format": "ddd HH:mm" },
    { "timeZone": "America/New_York", "showInStatusBar": false }
  ]
}
```

Run **Own Clock: Add Time Zone** or **Own Clock: Remove Time Zone** from the Command Palette to change the list without editing JSON. See [all options of a time zone](docs/time-zones.md#time-zone-options).

### Work hours

Set `ownClock.workHours` to see in the tooltip who is at work. One range applies to all zones in their own local time.

```json
{
  "ownClock.workHours": "09:00-17:00"
}
```

A filled green dot means **Within work hours**, an empty gray dot means **Outside work hours**. With at least one additional zone, the tooltip also shows when all zones are at work at the same time. See the [rules for weekends, overnight shifts and the work hours overlap](docs/time-zones.md#work-hours).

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

Every color setting also accepts a hex color such as `#c6fff5`, a CSS color name such as `orange`, or a theme color ID such as `statusBar.foreground`. A hex color or a CSS color name applies only to dark themes. Set the color for light themes in the setting with the suffix `Light`, for example `ownClock.colorLight`. See [all rules and defaults for colors](docs/appearance.md#colors).

### Icon and position

Set `ownClock.icon` to `default` for the built-in clock, or to `custom` for a [codicon](https://code.visualstudio.com/api/references/icons-in-labels#icon-listing) from `ownClock.customIcon`. Set `ownClock.alignment` to `left` or `right` to choose the side of the status bar. See [icons](docs/appearance.md#icons) and [alignment and priority](docs/appearance.md#alignment-and-priority).

### Tooltip

Hover over a clock to see its full local date, ISO week, time zone and UTC offset. The tooltip also shows a [calendar](docs/appearance.md#calendar) and, with additional zones, a [comparison table](docs/time-zones.md#time-zone-comparison). Click a zone name in the table to copy the current time in that zone.

## Commands

| Command                         | ID                          | Purpose                                                                                                      |
| ------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Own Clock: Copy Date and Time   | `ownClock.copy`             | [Copy](docs/commands.md#copy-date-and-time) the time in the format of the clock or in `ownClock.copyFormat`. |
| Own Clock: Insert Date and Time | `ownClock.insert`           | [Insert](docs/commands.md#insert-date-and-time) the time at every cursor in a format that you choose.        |
| Own Clock: Convert Timestamp    | `ownClock.convertTimestamp` | [Convert](docs/commands.md#convert-a-timestamp) a Unix or ISO 8601 timestamp to all your time zones.         |
| Own Clock: Add Time Zone        | `ownClock.addTimeZone`      | [Add](docs/time-zones.md#adding-and-removing-time-zones) a zone to `ownClock.timeZones`.                     |
| Own Clock: Remove Time Zone     | `ownClock.removeTimeZone`   | [Remove](docs/time-zones.md#adding-and-removing-time-zones) a zone from `ownClock.timeZones`.                |
| Own Clock: Toggle Clock         | `ownClock.toggle`           | [Hide or show](docs/commands.md#hide-and-show-the-clock) all clocks.                                         |

Set `ownClock.clickAction` to `copy`, `insert` or `none` to control what happens when you click a clock.

Copy and insert accept a format and a time zone as [arguments of a keyboard shortcut](docs/commands.md#keyboard-shortcuts). Add this entry to `keybindings.json` to copy the date:

```json
[
  {
    "key": "ctrl+alt+c",
    "command": "ownClock.copy",
    "args": { "format": "YYYY-MM-DD" }
  }
]
```

## Accessibility and limitations

Screen readers announce the full date and time of the main clock, and the label and time of each additional clock. See the [screen reader labels](docs/appearance.md#screen-readers).

The clock uses the status bar font. Own Clock cannot change its family, weight or size. The custom icon setting accepts icon IDs only.

## License

[MIT](LICENSE)

The built-in clock icon comes from [Lucide](https://lucide.dev) under the ISC License, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
