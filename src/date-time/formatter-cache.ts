// The clock renders up to every second; a new Intl.DateTimeFormat for every render is expensive.
const formatters = new Map<string, Intl.DateTimeFormat>();
let lastSystemZone: string | undefined;

export function clearFormatterCache(): void {
  formatters.clear();
  lastSystemZone = undefined;
}

/** Read the current zone without reusing a formatter tied to a previous system zone. */
export function getSystemTimeZone(): string {
  // A TZ value that ICU cannot resolve, for example UTC+1, gives undefined instead of a zone.
  const systemZone = new Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
  if (lastSystemZone !== undefined && lastSystemZone !== systemZone) {
    clearFormatterCache();
  }
  lastSystemZone = systemZone;
  return systemZone;
}

export function getFormatter(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    // Localized names must match the Gregorian numeric tokens, ISO weeks and calendar grid.
    formatter = new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory' });
    formatters.set(key, formatter);
  }
  return formatter;
}
