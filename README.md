# Own Clock

Date and time in the VS Code status bar.

## Features

- Formats based on `Intl.DateTimeFormat`, so names and separators follow your locale.
- Custom text color: a hex color or a theme color id.
- Font styles through Unicode characters (bold, sans-serif, monospace).
- A click on the clock copies the date and time to the clipboard.
- The tooltip shows the full date and the ISO week number.

## Settings

| Setting              | Default   | Description                                                                                                     |
| -------------------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| `ownClock.format`    | `time`    | `time`, `datetime`, `iso` or a custom pattern.                                                                  |
| `ownClock.color`     | _(empty)_ | Hex color (`#rrggbb`, `#rrggbbaa`) or theme color id, for example `statusBar.foreground`. Empty uses the theme. |
| `ownClock.fontStyle` | `normal`  | `normal`, `bold`, `sansSerif`, `sansSerifBold` or `monospace`.                                                  |

Example `settings.json`:

```json
{
  "ownClock.format": "datetime",
  "ownClock.color": "#9cdcfe",
  "ownClock.fontStyle": "monospace"
}
```

## Commands

| Command                       | ID              |
| ----------------------------- | --------------- |
| Own Clock: Copy Date and Time | `ownClock.copy` |

## Font styles and limits

The status bar API of VS Code has no font family, weight or size. Because of this, `ownClock.fontStyle` replaces digits and letters with characters from the Unicode block "Mathematical Alphanumeric Symbols", for example the monospace digits U+1D7F6 to U+1D7FF. Characters without a mapping, such as `:` or `-`, stay unchanged.

Screen readers get the plain text, not the replaced characters.

How the characters look depends on the fonts of your system.

## License

[MIT](LICENSE)
