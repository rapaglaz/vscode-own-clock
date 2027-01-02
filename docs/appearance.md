# Appearance

This page describes colors, icons, the position of the clock, the tooltip and the screen reader labels. See the [README](../README.md) for an overview.

## Colors

The [palette](../README.md#colors) has a dark and a light variant of every color. VS Code selects the variant for the current theme.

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

| Dark theme                                                                                 | Light theme                                                                                 |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| ![Clocks with light colors on a dark status bar](../images/screenshot-status-bar-dark.png) | ![Clocks with dark colors on a light status bar](../images/screenshot-status-bar-light.png) |

## Icons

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

## Alignment and priority

Set `ownClock.alignment` to `left` or `right`. On either side, a lower `ownClock.priority` places the clock closer to the outer edge. Additional clocks follow the main clock in list order.

## Calendar

Hover over a clock to see its full local date, ISO week, time zone and UTC offset.

The calendar shows the month and highlights the current day in the hovered clock's time zone. Today is bold, with its own color and a subtle background from the theme. High contrast themes may have no background. Month and weekday names follow `ownClock.locale`. Set `ownClock.tooltipCalendar` to `false` to hide the calendar.

- The main clock uses the locale's first day of the week. Set `ownClock.weekStart` to `monday` to start every week on Monday.
- Additional clocks use the zone's territory by default. For example, New York starts the week on Sunday. Set the entry's `weekStart` to `mon` or `monday` for Monday. The fallback for missing week data is Monday.

Use `ownClock.tooltipHeaderColor` for the date and `ownClock.tooltipTodayColor` for today. The two [colors](#colors) are independent. By default, today is red. The color of the date is the first valid one in this order:

1. `ownClock.tooltipHeaderColor`, in all tooltips.
2. The `color` of the time zone, in the tooltip of an additional zone. It shows which clock the tooltip belongs to.
3. Cyan in dark themes and red in light themes.

In light themes, the [rules for light colors](#colors) apply first. For the normal text color, use `editorHoverWidget.foreground`.

The screenshots show the tooltip of Tokyo with `"color": "ownClock.pink"` and `"ownClock.workHours": "08:00-18:00"`.

| Dark theme                                                                                                  | Light theme                                                                                                  |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| ![Tooltip of Tokyo in a dark theme with the date in light pink](../images/screenshot-tooltip-zone-dark.png) | ![Tooltip of Tokyo in a light theme with the date in dark pink](../images/screenshot-tooltip-zone-light.png) |

## Screen readers

Screen readers announce the main clock's full date and time to the minute using the selected locale, zone and hour cycle. With work hours enabled, the label includes the status of every zone, including the main clock and tooltip-only zones. With at least one additional zone, it also includes the [work hours overlap](time-zones.md#work-hours) in the main clock's local time.

For each additional status bar clock, screen readers announce the label and time in its configured format, also when `showLabel` is `false`. They skip separators.
