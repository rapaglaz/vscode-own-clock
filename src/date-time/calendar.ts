import type { ZonedParts } from './time-zone';

/**
 * Rows of a month calendar; month is 1-12. Weeks start on `firstDay` as an ISO number (1 is
 * Monday, 7 is Sunday), by default Monday as in ISO 8601. Every row has seven days; undefined
 * stands for a day of the previous or the next month.
 */
export function monthGrid(year: number, month: number, firstDay = 1): (number | undefined)[][] {
  // UTC dates, because only the calendar matters here and UTC has no daylight saving time.
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Days of the previous month before the 1st. getUTCDay has 0 for Sunday, ISO has 7, so `% 7`.
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() - (firstDay % 7) + 7) % 7;
  const rows: (number | undefined)[][] = [];
  for (let start = 1 - offset; start <= daysInMonth; start += 7) {
    rows.push(
      Array.from({ length: 7 }, (_, index) => {
        const day = start + index;
        return day >= 1 && day <= daysInMonth ? day : undefined;
      }),
    );
  }
  return rows;
}

/** ISO weeks start on Monday. Week 1 contains the first Thursday of the year. */
export function isoWeekOf(parts: Pick<ZonedParts, 'year' | 'month' | 'day'>): number {
  // UTC arithmetic on the calendar date avoids errors from daylight saving time.
  const day = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const weekday = day.getUTCDay() || 7;
  // The Thursday of the same week decides the year that the week belongs to.
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  return Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7);
}
