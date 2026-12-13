import { describe, expect, it, vi } from 'vitest';
import { createClockSchedule, msUntilNextTick } from './schedule';

const at = (iso: string): number => Date.parse(iso);

describe('createClockSchedule', () => {
  it('refreshes the whole clock on restart and at minute boundaries', ({ onTestFinished }) => {
    vi.useFakeTimers({ now: at('2026-12-12T22:41:58.500Z') });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const render = vi.fn();
    const schedule = createClockSchedule(render);
    schedule.restart('second');
    vi.advanceTimersByTime(1_500);
    expect(render.mock.calls.map(([, refreshMinute]) => refreshMinute)).toEqual([
      true,
      false,
      true,
    ]);

    schedule.restart('minute');
    expect(render).toHaveBeenCalledTimes(4);
    expect(render).toHaveBeenLastCalledWith(new Date('2026-12-12T22:42:00Z'), true);
    vi.advanceTimersByTime(59_999);
    expect(render).toHaveBeenCalledTimes(4);
    expect(vi.getTimerCount()).toBe(1);
    schedule.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shows the new minute within seconds after timers stood still, as in sleep', ({
    onTestFinished,
  }) => {
    vi.useFakeTimers({ now: at('2026-12-12T22:41:15Z') });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const render = vi.fn();
    const schedule = createClockSchedule(render);
    schedule.restart('minute');
    expect(render).toHaveBeenCalledTimes(1);

    // setSystemTime moves the wall clock and keeps the remaining time of pending timers.
    vi.setSystemTime(at('2026-12-13T00:30:00Z'));
    vi.advanceTimersByTime(5_000);
    expect(render).toHaveBeenCalledTimes(2);
    expect(render).toHaveBeenLastCalledWith(new Date('2026-12-13T00:30:05Z'), true);
    schedule.stop();
  });
});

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
