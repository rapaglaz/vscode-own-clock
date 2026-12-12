import { isFontStyle } from './font-style';
import { isHourCycle } from './format';
import type { Alignment, ClockConfig } from './types';

/** Low enough to put the clock at the outer edge, past the items of most other extensions. */
export const DEFAULT_PRIORITY = -10_000;

export type RawConfig = {
  format?: unknown;
  color?: unknown;
  fontStyle?: unknown;
  locale?: unknown;
  hourCycle?: unknown;
  alignment?: unknown;
  priority?: unknown;
};

export function isAlignment(value: unknown): value is Alignment {
  return value === 'left' || value === 'right';
}

/**
 * Turns raw setting values into a valid config. settings.json accepts any value from the
 * user, and a wrong type must not break the clock, so every invalid value gets its default.
 */
export function normalizeConfig(raw: RawConfig): ClockConfig {
  return {
    format: asString(raw.format, 'time'),
    color: asString(raw.color, ''),
    fontStyle: isFontStyle(raw.fontStyle) ? raw.fontStyle : 'normal',
    locale: asString(raw.locale, ''),
    hourCycle: isHourCycle(raw.hourCycle) ? raw.hourCycle : 'auto',
    alignment: isAlignment(raw.alignment) ? raw.alignment : 'right',
    priority:
      typeof raw.priority === 'number' && Number.isFinite(raw.priority)
        ? raw.priority
        : DEFAULT_PRIORITY,
  };
}

/**
 * Converts the setting into the priority of VS Code. VS Code shows a higher priority more to
 * the left on both sides. The setting means "lower = closer to the outer edge" instead, so that
 * one default works on both sides; on the left side the sign is inverted.
 */
export function statusBarPriority(alignment: Alignment, priority: number): number {
  // `0 - priority` instead of `-priority`, so that 0 stays 0 and never becomes -0.
  return alignment === 'right' ? priority : 0 - priority;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}
