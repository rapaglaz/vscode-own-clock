export type TickUnit = 'second' | 'minute';

const UNIT_MS: Record<TickUnit, number> = {
  second: 1_000,
  minute: 60_000,
};

// Timers stand still while the computer sleeps, so a timer for the next minute can show an old
// time for up to a minute after resume. Wake-ups within the rendered minute do not render.
const MAX_WAIT_MS = 5_000;

/**
 * Milliseconds from `now` until the next full second or minute.
 * Exactly on a boundary it returns a full unit, so that one boundary never renders twice.
 * All current time zone offsets are whole minutes, so boundaries in epoch time are also
 * boundaries in local time.
 */
export function msUntilNextTick(now: number, unit: TickUnit): number {
  const size = UNIT_MS[unit];
  // The double modulo keeps the remainder positive for dates before 1970.
  const elapsed = ((now % size) + size) % size;
  return size - elapsed;
}

/** Drive all clocks with one timer. Restarts and recovery always refresh the entire display. */
export function createClockSchedule(render: (now: Date, refreshMinute: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let renderFailed = false;

  function stop(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  function restart(unit: TickUnit): void {
    stop();
    let lastRenderedMinute: number | undefined;

    function tick(): void {
      const now = new Date();
      const started = now.getTime();
      const minute = Math.floor(started / UNIT_MS.minute);
      if (unit === 'minute' && !renderFailed && minute === lastRenderedMinute) {
        timer = setTimeout(tick, Math.min(msUntilNextTick(started, unit), MAX_WAIT_MS));
        return;
      }
      const deadline = started + msUntilNextTick(started, unit);
      try {
        render(now, renderFailed || minute !== lastRenderedMinute);
        lastRenderedMinute = minute;
        renderFailed = false;
      } catch (error) {
        if (!renderFailed) {
          console.error('Own Clock: could not refresh the clock.', error);
        }
        renderFailed = true;
        // Wait for the next boundary to avoid a tight retry loop on slow failures.
        timer = setTimeout(tick, msUntilNextTick(Date.now(), unit));
        return;
      }
      // Catch up immediately if rendering crossed the boundary or the system clock went back.
      const finished = Date.now();
      const delay = finished < started ? 0 : Math.max(0, deadline - finished);
      timer = setTimeout(tick, Math.min(delay, MAX_WAIT_MS));
    }

    tick();
  }

  return { restart, stop };
}
