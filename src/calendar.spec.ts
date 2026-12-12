import { describe, expect, it } from 'vitest';
import { monthGrid } from './calendar';

const _ = undefined;

describe('monthGrid', () => {
  it('starts the first row on Monday with empty days before the 1st', () => {
    // 1 December 2026 is a Tuesday.
    const grid = monthGrid(2026, 12);
    expect(grid[0]).toEqual({ week: 49, days: [_, 1, 2, 3, 4, 5, 6] });
    expect(grid[1]).toEqual({ week: 50, days: [7, 8, 9, 10, 11, 12, 13] });
  });

  it('fills the last row with empty days after the end of the month', () => {
    const grid = monthGrid(2026, 12);
    expect(grid.at(-1)).toEqual({ week: 53, days: [28, 29, 30, 31, _, _, _] });
    expect(grid).toHaveLength(5);
  });

  it('has a full first row for a month which starts on Monday', () => {
    // 1 June 2026 is a Monday.
    expect(monthGrid(2026, 6)[0]).toEqual({ week: 23, days: [1, 2, 3, 4, 5, 6, 7] });
  });

  it('has six rows for a month which starts on Sunday', () => {
    // 1 March 2026 is a Sunday.
    const grid = monthGrid(2026, 3);
    expect(grid[0]).toEqual({ week: 9, days: [_, _, _, _, _, _, 1] });
    expect(grid).toHaveLength(6);
  });

  it('has four rows for a February with 28 days which starts on Monday', () => {
    // 1 February 2021 is a Monday.
    expect(monthGrid(2021, 2).map(row => row.week)).toEqual([5, 6, 7, 8]);
  });

  it('keeps week 53 of the previous year at the start of January', () => {
    // 1 January 2027 is a Friday and belongs to week 53 of 2026.
    expect(monthGrid(2027, 1).map(row => row.week)).toEqual([53, 1, 2, 3, 4]);
  });

  it('handles 29 February in a leap year', () => {
    expect(monthGrid(2028, 2).at(-1)?.days).toContain(29);
  });
});
