/**
 * Formats for the QuickPick of the insert command: the format of the clock first, then the
 * configured formats. Empty entries and duplicates are removed, because they give equal items.
 */
export function insertChoices(clockFormat: string, formats: readonly string[]): string[] {
  const choices = new Set<string>();
  for (const format of [clockFormat, ...formats]) {
    const trimmed = format.trim();
    if (trimmed !== '') {
      choices.add(trimmed);
    }
  }
  return [...choices];
}

/**
 * Reads the format from the argument of a keybinding, for example `{ "format": "YYYY-MM-DD" }`.
 * Returns undefined for anything else, so that the command falls back to the QuickPick.
 */
export function parseInsertArgs(args: unknown): string | undefined {
  if (typeof args !== 'object' || args === null || !('format' in args)) {
    return undefined;
  }
  return asFormat(args.format);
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
