import type { IconMode, IconPosition } from '../config/types';

/**
 * Built-in icon: Lucide clock-3 from images/clock.ttf, see icons in manifest/contributes.json.
 * The codicon `clock` looks like a stopwatch. The icon is monochrome and has the color of the clock.
 */
export const DEFAULT_ICON = '$(own-clock-clock)';

// Icon id as VS Code accepts it in labels, for example `watch` or `sync~spin`, optionally in
// `$(...)`. Keep in sync with the pattern of ownClock.customIcon in manifest/settings.json.
const ICON_ID = /^(?:([A-Za-z0-9-]+(?:~[A-Za-z]+)?)|\$\(([A-Za-z0-9-]+(?:~[A-Za-z]+)?)\))$/;

/**
 * Returns the icon as text for the status bar, or an empty string for no icon. A custom value is
 * a codicon ID or an icon ID contributed by another extension. Only the syntax is checked. Text,
 * emoji and glyphs of icon fonts such as Nerd Fonts are not possible, because the status bar uses
 * the font of the system.
 */
export function resolveIcon(mode: IconMode, customIcon: string): string {
  switch (mode) {
    case 'none':
      return '';
    case 'default':
      return DEFAULT_ICON;
    case 'custom': {
      const match = ICON_ID.exec(customIcon.trim());
      const id = match?.[1] ?? match?.[2];
      // The user has chosen an icon, so an empty or invalid value shows the built-in one.
      return id === undefined ? DEFAULT_ICON : `$(${id})`;
    }
  }
}

// One space is too narrow next to an icon; the label of the status bar has `white-space: pre`,
// so both spaces stay.
const ICON_GAP = '  ';

export function withIcon(text: string, icon: string, position: IconPosition): string {
  if (icon === '') {
    return text;
  }
  return position === 'before' ? `${icon}${ICON_GAP}${text}` : `${text}${ICON_GAP}${icon}`;
}
