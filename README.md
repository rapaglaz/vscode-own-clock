# Own Clock

Date and time in the VS Code status bar.

## Features

- Formats based on `Intl.DateTimeFormat`, so names and separators follow your locale.
- Custom text color: a hex color or a theme color id.
- Bold and italic names through Unicode characters.
- A click on the clock copies the date and time to the clipboard.
- The tooltip shows the full date and the ISO week number.

## Settings

| Setting              | Default   | Description                                                                                                                      |
| -------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `ownClock.format`    | `time`    | `time`, `datetime`, `iso` or a custom pattern, see [Format](#format).                                                            |
| `ownClock.locale`    | _(empty)_ | Locale for names and presets, for example `de-DE`. Empty or an invalid tag uses the default locale.                              |
| `ownClock.hourCycle` | `auto`    | `auto`, `12h` or `24h`. Forces the hours in the presets `time` and `datetime`, independent of the locale.                        |
| `ownClock.color`     | _(empty)_ | Hex color (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`) or theme color id, for example `statusBar.foreground`. Empty uses the theme. |
| `ownClock.fontStyle` | `normal`  | `normal`, `bold`, `italic` or `boldItalic`; changes only letters, see [Font styles and limits](#font-styles-and-limits).         |
| `ownClock.alignment` | `right`   | `left` or `right`: side of the status bar.                                                                                       |
| `ownClock.priority`  | `-10000`  | Position on the side of the status bar. A lower value puts the clock closer to the outer edge, on both sides.                    |

Example `settings.json`:

```json
{
  "ownClock.format": "ddd DD.MM. HH:mm",
  "ownClock.locale": "de-DE",
  "ownClock.color": "#9cdcfe",
  "ownClock.fontStyle": "bold"
}
```

## Format

Presets:

| Preset     | Example (`en-US`)       | Description                                       |
| ---------- | ----------------------- | ------------------------------------------------- |
| `time`     | `10:41 PM`              | Hours and minutes in the style of the locale      |
| `datetime` | `Sat, Dec 12, 10:41 PM` | Weekday, date and time in the style of the locale |
| `iso`      | `2026-12-12 22:41`      | Same for all locales                              |

With an empty `ownClock.locale` the presets follow the default locale, which is usually the display language of VS Code. With an English UI this gives a 12 hour clock. Set `"ownClock.hourCycle": "24h"` for 24 hours with any locale. In patterns, `HH` and `hh` choose the hours, and `ownClock.hourCycle` has no effect there.

Any other value is a pattern. Tokens:

| Token          | Output           | Example (`en-US`)  |
| -------------- | ---------------- | ------------------ |
| `YYYY` / `YY`  | Year             | `2026` / `26`      |
| `MMMM` / `MMM` | Month name       | `December` / `Dec` |
| `MM` / `M`     | Month            | `01` / `1`         |
| `DD` / `D`     | Day of the month | `03` / `3`         |
| `dddd` / `ddd` | Weekday name     | `Saturday` / `Sat` |
| `HH` / `H`     | Hour, 0-23       | `05` / `5`         |
| `hh` / `h`     | Hour, 1-12       | `10` / `10`        |
| `A`            | Day period       | `PM`               |
| `mm` / `m`     | Minute           | `04` / `4`         |
| `ss` / `s`     | Second           | `09` / `9`         |
| `WW` / `W`     | ISO 8601 week    | `05` / `5`         |

- Names come from `Intl.DateTimeFormat` and follow `ownClock.locale`. Numbers are always ASCII digits.
- Text in `[brackets]` stays as it is. Use brackets for letters which are also tokens, for example `[Uhr]`.
- When the pattern has a day token, month names use the form for a date. For example in Polish `D MMMM` gives `12 grudnia`, but `MMMM YYYY` gives `grudzień 2026`.
- With `ss` or `s` the clock updates every second, otherwise at every full minute.

Examples:

| Pattern               | Output (`de-DE`)          |
| --------------------- | ------------------------- |
| `ddd DD.MM. HH:mm`    | `Sa 12.12. 22:41`         |
| `[KW] W, HH:mm:ss`    | `KW 50, 22:41:07`         |
| `D. MMMM, H:mm [Uhr]` | `12. Dezember, 22:41 Uhr` |

## Commands

| Command                       | ID              |
| ----------------------------- | --------------- |
| Own Clock: Copy Date and Time | `ownClock.copy` |

## Font styles and limits

The status bar API of VS Code has no font family, weight or size. Because of this, `ownClock.fontStyle` replaces the letters A-Z and a-z with characters from the Unicode block "Mathematical Alphanumeric Symbols", for example bold letters from U+1D400.

Digits and all other characters stay unchanged, for two reasons:

- Unicode has no italic digits.
- The font of the status bar does not contain these characters, so the system draws them with a fallback font. Digits from the real font look better and are the same in all styles.

So the style is visible only in names and AM/PM, for example with the format `ddd HH:mm`. With a format of only digits, such as `HH:mm`, the style changes nothing.

Screen readers get the plain text, not the replaced characters.

## License

[MIT](LICENSE)
