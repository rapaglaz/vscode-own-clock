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
