import { isFontStyle } from './font-style';
import { isHourCycle } from './format';
import type { ClockConfig } from './types';

/** Low enough to put the clock right of the items of most other extensions. */
export const DEFAULT_PRIORITY = -10_000;

export type RawConfig = {
  format?: unknown;
  color?: unknown;
  fontStyle?: unknown;
  locale?: unknown;
  hourCycle?: unknown;
  priority?: unknown;
};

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
    priority:
      typeof raw.priority === 'number' && Number.isFinite(raw.priority)
        ? raw.priority
        : DEFAULT_PRIORITY,
  };
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}
