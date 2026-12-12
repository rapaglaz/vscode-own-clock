export type TickUnit = 'second' | 'minute';

const UNIT_MS: Record<TickUnit, number> = {
  second: 1_000,
  minute: 60_000,
};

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
