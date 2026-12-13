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

  it('catches up at once when a render crosses the next boundary', ({ onTestFinished }) => {
    vi.useFakeTimers({ now: at('2026-12-12T22:41:59.900Z') });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const render = vi.fn<(now: Date, refreshMinute: boolean) => void>();
    // A slow render: 300 ms pass, so the boundary at 22:42:00 is already behind.
    render.mockImplementationOnce(() => {
      vi.setSystemTime(Date.now() + 300);
    });
    const schedule = createClockSchedule(render);
    schedule.restart('second');
    vi.advanceTimersByTime(0);
    expect(render.mock.calls).toEqual([
      [new Date('2026-12-12T22:41:59.900Z'), true],
      [new Date('2026-12-12T22:42:00.200Z'), true],
    ]);
    schedule.stop();
  });

  it('renders again at once when the system clock went back during a render', ({
    onTestFinished,
  }) => {
    vi.useFakeTimers({ now: at('2026-12-12T22:41:30Z') });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const render = vi.fn<(now: Date, refreshMinute: boolean) => void>();
    render.mockImplementationOnce(() => {
      vi.setSystemTime(at('2026-12-12T22:41:28.500Z'));
    });
    const schedule = createClockSchedule(render);
    schedule.restart('second');
    vi.advanceTimersByTime(0);
    expect(render.mock.calls).toEqual([
      [new Date('2026-12-12T22:41:30Z'), true],
      [new Date('2026-12-12T22:41:28.500Z'), false],
    ]);
    schedule.stop();
  });

  it('retries a failed render with a full refresh and logs the error once', ({
    onTestFinished,
  }) => {
    vi.useFakeTimers({ now: at('2026-12-12T22:41:55.500Z') });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => {
      vi.useRealTimers();
      consoleError.mockRestore();
    });
    const render = vi.fn<(now: Date, refreshMinute: boolean) => void>();
    const fail = (): never => {
      throw new Error('render failed');
    };
    // The second and third render fail, all inside the same minute.
    render
      .mockImplementationOnce(() => {})
      .mockImplementationOnce(fail)
      .mockImplementationOnce(fail);
    const schedule = createClockSchedule(render);
    schedule.restart('second');
    vi.advanceTimersByTime(3_500);
    // Retries refresh the whole clock; after a success only the seconds change again.
    expect(render.mock.calls).toEqual([
      [new Date('2026-12-12T22:41:55.500Z'), true],
      [new Date('2026-12-12T22:41:56Z'), false],
      [new Date('2026-12-12T22:41:57Z'), true],
      [new Date('2026-12-12T22:41:58Z'), true],
      [new Date('2026-12-12T22:41:59Z'), false],
    ]);
    expect(consoleError).toHaveBeenCalledOnce();
    schedule.stop();
  });

  it('retries a failed render in minute mode only at the next minute', ({ onTestFinished }) => {
    vi.useFakeTimers({ now: at('2026-12-12T22:41:15Z') });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => {
      vi.useRealTimers();
      consoleError.mockRestore();
    });
    const render = vi.fn<(now: Date, refreshMinute: boolean) => void>();
    render.mockImplementationOnce(() => {
      throw new Error('render failed');
    });
    const schedule = createClockSchedule(render);
    schedule.restart('minute');
    vi.advanceTimersByTime(44_999);
    expect(render).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(render).toHaveBeenLastCalledWith(new Date('2026-12-12T22:42:00Z'), true);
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
