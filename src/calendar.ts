import { isoWeekOfDay } from './format';

/** One row of a month calendar, from Monday to Sunday. */
export type CalendarWeek = {
  /** ISO 8601 week number of the row. */
  week: number;
  /** Seven days of the month; undefined for days of the previous or the next month. */
  days: (number | undefined)[];
};

/** Rows of a month calendar with weeks from Monday, as ISO 8601 defines them; month is 1-12. */
export function monthGrid(year: number, month: number): CalendarWeek[] {
  // UTC dates, because only the calendar matters here and UTC has no daylight saving time.
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Days of the previous month before the 1st: 0 for a Monday, 6 for a Sunday.
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const weeks: CalendarWeek[] = [];
  for (let start = 1 - offset; start <= daysInMonth; start += 7) {
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = start + index;
      return day >= 1 && day <= daysInMonth ? day : undefined;
    });
    // Every day of a row is in the same ISO week, so the first day of the month in it is enough.
    const firstDay = days.find(day => day !== undefined) ?? 1;
    weeks.push({ week: isoWeekOfDay(year, month, firstDay), days });
  }
  return weeks;
}
