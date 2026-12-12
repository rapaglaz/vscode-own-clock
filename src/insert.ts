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
  const format = args.format;
  if (typeof format !== 'string' || format.trim() === '') {
    return undefined;
  }
  return format.trim();
}
