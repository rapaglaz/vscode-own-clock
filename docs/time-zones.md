# Time zones

This page describes additional time zones, their options and the work hours. See the [README](../README.md) for an overview.

## Additional time zones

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

## Time zone options

| Field             | Default                    | Purpose                                                                                         |
| ----------------- | -------------------------- | ----------------------------------------------------------------------------------------------- |
| `timeZone`        | Required                   | IANA name, for example `Asia/Tokyo`.                                                            |
| `label`           | Last part of the zone name | Text before the time in the status bar. Underscores in the default label become spaces.         |
| `showLabel`       | `true`                     | Set to `false` to show only the time in the status bar.                                         |
| `format`          | `time`                     | [Preset or pattern](../README.md#date-and-time-formats) for this status bar clock.              |
| `copyFormat`      | `ownClock.copyFormat`      | [Preset or pattern](commands.md#copy-date-and-time) for copying from the status bar or tooltip. |
| `color`           | Status bar text color      | [Color](appearance.md#colors) of the label and time, and of the date in the zone's tooltip.     |
| `colorLight`      | _(empty)_                  | [Color](appearance.md#colors) that replaces `color` in light themes.                            |
| `weekStart`       | `default`                  | Use the zone's territory for the calendar or set `mon` or `monday` for Monday.                  |
| `showInStatusBar` | `true`                     | Set to `false` to keep the zone in comparisons only.                                            |

Empty strings for the label, display format, copy format, colors and week start use their defaults. All clocks share the locale, hour cycle and click action. Clicking a zone uses its local time for copying, insert previews and inserted text. Its display format does not override the copy or insert settings.

## Adding and removing time zones

Run either command from the Command Palette.

- **Own Clock: Add Time Zone** lists unused zones with local times and UTC offsets. Choose a zone and where to show it. Enter a label, choose the display and copy formats, choose the color and select the first day of the week. Press Escape at any step to cancel. The command appends an object with all nine fields and opens the settings file. VS Code reveals the setting when supported. When `ownClock.timeZone` is empty, the list includes the system zone. Its status bar item stays hidden while the clock shows the same zone, for example until you travel.
- **Own Clock: Remove Time Zone** removes the selected entry. Each zone is shown once and the first entry wins, so removing it makes a later entry for the same zone take effect.

To edit or reorder entries, open `settings.json`. Press Ctrl+Space inside the array to insert **Time zone with all options** or **Tooltip-only time zone**. Press Ctrl+Space inside the quotes of `timeZone` to browse zone names.

The clock and both commands use the most specific explicit `ownClock.timeZones` list for the active editor. VS Code checks workspace folder, workspace and user settings in that order. While no text editor is active, the folder of the last one applies. If the list is unset at every scope, Add writes to user settings.

## Status bar separators

By default, `|` stands before each additional clock in the status bar. Set `ownClock.statusBarTimeZoneSeparator` to other text such as `·`, or to an icon such as `$(dash)`. Each separator is a separate status bar item. VS Code leaves its standard gap on both sides. An empty string removes the separators and leaves only the gap between clocks.

Separators are dimmed by default, so that the times stand out. High contrast themes use the full text color. Set `ownClock.statusBarTimeZoneSeparatorColor` to change the [color](appearance.md#colors) of all separators, for example to `statusBar.foreground` for the full text color.

## Work hours

Set `ownClock.workHours` to see in the tooltip who is at work. A dot appears before the zone name in each comparison row and in the header for the hovered clock. A filled green dot means **Within work hours**, an empty gray dot means **Outside work hours**. Hover over the dot to read the status. One range applies to all zones in their own local time. An empty string hides the status.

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
Work hours overlap: 15:00-17:00 (2 h)
```

This is the result for `09:00-17:00` in Berlin, London and New York in December, in the tooltip of Berlin. The line follows these rules:

- It can be shorter than `ownClock.workHours`, because the same local hours start at different moments in zones with different UTC offsets. For example, `08:00-17:00` in Berlin and UTC gives an overlap of 8 h in winter and 7 h in summer.
- It counts the main clock and all entries of `ownClock.timeZones`, also the zones that appear only in the tooltip.
- It shows the local time of the hovered clock and considers daylight saving time, weekends and overnight shifts of every zone.
- It shows the current range or the next one. The weekday appears when the range starts on a later day, for example `Wed 15:00-17:00 (2 h)`.
- It shows `none in the next 7 days` without an overlap today and in the next six days. This is common for distant zones, for example Berlin and Tokyo in winter.

## Time zone comparison

The table shows each distinct zone other than the hovered zone. It starts with the main clock's zone when applicable, then follows the configured list. The table is hidden when there is no other valid zone.

Click a zone name in the table to copy the current time in that zone, even if the zone appears only in the tooltip. The [copy format](commands.md#copy-date-and-time) follows the same rules as a status bar click. The links work even when `ownClock.clickAction` is `insert` or `none`.

For the [Berlin example](#additional-time-zones), the main clock's tooltip shows the following times.

| Time zone | Time      | Difference |
| --------- | --------- | ---------- |
| London    | Sat 21:41 | -1 h       |
| Tokyo     | Sun 06:41 | +8 h       |
| New York  | Sat 16:41 | -6 h       |

Differences account for daylight saving time in both zones. The table uses the first configured name for each zone, even when several aliases resolve to it. Each clock keeps its own IANA name in the header. Custom labels apply to the status bar. Enable [work hours](#work-hours) to show a dot with the status before each name and the work hours overlap below the table.
