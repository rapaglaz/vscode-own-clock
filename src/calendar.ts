/**
 * Rows of a month calendar with weeks from Monday, as ISO 8601 defines them; month is 1-12.
 * Every row has seven days; undefined stands for a day of the previous or the next month.
 */
export function monthGrid(year: number, month: number): (number | undefined)[][] {
  // UTC dates, because only the calendar matters here and UTC has no daylight saving time.
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Days of the previous month before the 1st: 0 for a Monday, 6 for a Sunday.
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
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
