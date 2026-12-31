# Commands

This page describes the details of the commands and their arguments. See the [README](../README.md) for an overview.

## Copy date and time

**Own Clock: Copy Date and Time** uses the first non-empty format in this order.

1. The additional zone's `copyFormat`, when copying from that zone.
2. The global `ownClock.copyFormat`.
3. The main clock's `ownClock.format`.

In the [Berlin example](time-zones.md#additional-time-zones), Tokyo displays `ddd HH:mm` and copies `rfc3339`.
This example displays hours and minutes and copies a timestamp with seconds and the UTC offset.

```json
{
  "ownClock.format": "HH:mm",
  "ownClock.copyFormat": "rfc3339"
}
```

## Insert date and time

Open a writable editor and run **Own Clock: Insert Date and Time**. Choose a format to insert the current date and time at every cursor. Each selection is replaced.

- **Clock** shows the main clock's format first.
- **Formats** shows previews for `ownClock.insertFormats`. The picker trims whitespace and skips empty entries, duplicates and the clock's format.
- **Custom format…** previews a preset or pattern as you type. The input remembers the last custom format.

Set `ownClock.insertInContextMenu` to `true` to add the command to the context menu of writable editors.

## Convert a timestamp

Select a timestamp and run **Own Clock: Convert Timestamp**. The list shows this moment in the main time zone, in all zones of `ownClock.timeZones` and in UTC, for example `2026-12-15 12:00:00 +01:00`. A zone with a custom label appears under that label. Select a row to copy it. With several selections, the first one counts.

The command accepts these values, also in quotes:

- Unix seconds (9 or 10 digits, optionally with a fraction)
- Unix milliseconds (12 or 13 digits)
- ISO 8601 date and time with `Z` or an offset, for example `2026-12-15T11:00:00Z` or `2026-12-15 12:00+01:00`. A space before the offset is accepted, so a copied row can be converted again

Without a selection, or with a value that is not accepted, the command asks for a value. An ISO 8601 value without an offset is not accepted, because its time zone is unknown.

## Hide and show the clock

**Own Clock: Toggle Clock** hides or shows all clocks together. The choice persists across restarts. Other open windows pick it up at their next start. Use `ownClock.hidden` in a keybinding's `when` clause to check whether the clocks are hidden.

## Keyboard shortcuts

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
