import { resolveTimeZone } from '../date-time/time-zone';
import { DEFAULT_FORMAT } from '../date-time/format';

export type InsertSections = {
  /** Format of the clock; an empty setting renders as the default preset, so it shows that. */
  clock: string;
  /** Configured formats without the format of the clock. */
  formats: string[];
};

/**
 * Sections for the QuickPick of the insert command. Formats are trimmed, and empty entries and
 * duplicates are removed, because they would give equal items.
 */
export function insertSections(clockFormat: string, formats: readonly string[]): InsertSections {
  const clock = clockFormat.trim() || DEFAULT_FORMAT;
  const others = new Set<string>();
  for (const format of formats) {
    const trimmed = format.trim();
    if (trimmed !== '' && trimmed !== clock) {
      others.add(trimmed);
    }
  }
  return { clock, formats: [...others] };
}

/**
 * Format of the copy command: the copy format setting, or the format of the clock when the
 * setting is empty. An empty clock format renders as the default preset, so it returns that.
 */
export function resolveCopyFormat(clockFormat: string, copyFormat: string): string {
  return copyFormat.trim() || clockFormat.trim() || DEFAULT_FORMAT;
}

// A zone-only argument keeps the insert picker and the configured copy format.
export function parseFormatArgs(args: unknown): { format?: string; timeZone?: string } {
  if (typeof args !== 'object' || args === null) {
    return {};
  }
  return {
    format: 'format' in args ? asFormat(args.format) : undefined,
    timeZone:
      'timeZone' in args && typeof args.timeZone === 'string'
        ? resolveTimeZone(args.timeZone)
        : undefined,
  };
}

/**
 * Reads the last custom format from the global state. The state can hold anything, for example
 * after a sync conflict, so a wrong value means "no custom format yet".
 */
export function parseStoredFormat(value: unknown): string | undefined {
  return asFormat(value);
}

function asFormat(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  return value.trim();
}
