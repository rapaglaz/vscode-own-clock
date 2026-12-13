import { describe, expect, it } from 'vitest';
import { monthGrid } from './calendar';

const _ = undefined;

describe('monthGrid', () => {
  it('starts the first row on Monday with empty days before the 1st', () => {
    // 1 December 2026 is a Tuesday.
    const grid = monthGrid(2026, 12);
    expect(grid[0]).toEqual([_, 1, 2, 3, 4, 5, 6]);
    expect(grid[1]).toEqual([7, 8, 9, 10, 11, 12, 13]);
  });

  it('fills the last row with empty days after the end of the month', () => {
    const grid = monthGrid(2026, 12);
    expect(grid.at(-1)).toEqual([28, 29, 30, 31, _, _, _]);
    expect(grid).toHaveLength(5);
  });

  it('has a full first row for a month which starts on Monday', () => {
    // 1 June 2026 is a Monday.
    expect(monthGrid(2026, 6)[0]).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('has six rows for a month which starts on Sunday', () => {
    // 1 March 2026 is a Sunday.
    const grid = monthGrid(2026, 3);
    expect(grid[0]).toEqual([_, _, _, _, _, _, 1]);
    expect(grid).toHaveLength(6);
  });

  it('has four rows for a February with 28 days which starts on Monday', () => {
    // 1 February 2021 is a Monday.
    expect(monthGrid(2021, 2)).toHaveLength(4);
  });

  it('starts January 2027 on Friday', () => {
    expect(monthGrid(2027, 1)[0]).toEqual([_, _, _, _, 1, 2, 3]);
  });

  it('handles 29 February in a leap year', () => {
    expect(monthGrid(2028, 2).at(-1)).toContain(29);
  });

  it('starts the rows on Sunday', () => {
    // 1 December 2026 is a Tuesday.
    const grid = monthGrid(2026, 12, 7);
    expect(grid[0]).toEqual([_, _, 1, 2, 3, 4, 5]);
    expect(grid.at(-1)).toEqual([27, 28, 29, 30, 31, _, _]);
  });

  it('has a full first row for a month which starts on Sunday with weeks from Sunday', () => {
    // 1 March 2026 is a Sunday.
    expect(monthGrid(2026, 3, 7)[0]).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('starts the rows on Saturday', () => {
    expect(monthGrid(2026, 12, 6)[0]).toEqual([_, _, _, 1, 2, 3, 4]);
    // 1 August 2026 is a Saturday.
    expect(monthGrid(2026, 8, 6)[0]).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});
