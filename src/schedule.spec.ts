import { describe, expect, it } from 'vitest';
import { msUntilNextTick } from './schedule';

const at = (iso: string): number => Date.parse(iso);

describe('msUntilNextTick', () => {
  it('returns the rest of the current second', () => {
    expect(msUntilNextTick(at('2026-12-12T22:41:07.250Z'), 'second')).toBe(750);
  });

  it('returns the rest of the current minute', () => {
    expect(msUntilNextTick(at('2026-12-12T22:41:07.250Z'), 'minute')).toBe(52_750);
  });

  it('returns a full unit exactly on a boundary', () => {
    expect(msUntilNextTick(at('2026-12-12T22:41:00.000Z'), 'second')).toBe(1_000);
    expect(msUntilNextTick(at('2026-12-12T22:41:00.000Z'), 'minute')).toBe(60_000);
  });

  it('returns 1 ms just before a boundary', () => {
    expect(msUntilNextTick(at('2026-12-12T22:41:59.999Z'), 'minute')).toBe(1);
  });

  it('stays positive for dates before 1970', () => {
    expect(msUntilNextTick(at('1969-12-31T23:59:59.250Z'), 'second')).toBe(750);
  });
});
