// The game calendar (0104): Year 1, month 1, day 1, hour 0 at the galaxy's real start time;
// 365-day years with no leap years; 12 months with the familiar lengths; 24-hour days.

import { z } from 'zod';
import { GAME_MONTH_LENGTHS, GAME_MS_PER_YEAR, MS_PER_DAY, MS_PER_HOUR } from './constants.js';
import { RealTimestampSchema, toGameDuration } from './duration.js';
import { TimeError } from './errors.js';

/** A point on a galaxy's game calendar (0104). Year 1 is the galaxy's first year. */
export const GameDateSchema = z.object({
  year: z.number().int().min(1),
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(31),
  hour: z.number().int().min(0).max(23),
  dayOfYear: z.number().int().min(1),
});
export type GameDate = z.infer<typeof GameDateSchema>;

function assertTimestamp(value: number, name: string): void {
  if (!RealTimestampSchema.safeParse(value).success || !Number.isSafeInteger(value)) {
    throw new TimeError(
      'INVALID_TIMESTAMP',
      `${name} must be integer epoch milliseconds (got ${value}).`,
    );
  }
}

/** The game date at real time `nowMs` in a galaxy that started at real time `galaxyStartMs`. */
export function gameDateAt(galaxyStartMs: number, nowMs: number): GameDate {
  assertTimestamp(galaxyStartMs, 'galaxyStartMs');
  assertTimestamp(nowMs, 'nowMs');
  if (nowMs < galaxyStartMs) {
    throw new TimeError('BEFORE_START', 'There is no game date before the galaxy starts.');
  }
  const elapsed = toGameDuration(nowMs - galaxyStartMs);
  const year = Math.floor(elapsed / GAME_MS_PER_YEAR) + 1;
  const intoYear = elapsed % GAME_MS_PER_YEAR;
  const dayIndex = Math.floor(intoYear / MS_PER_DAY);
  const hour = Math.floor((intoYear % MS_PER_DAY) / MS_PER_HOUR);

  let month = 1;
  let day = dayIndex;
  for (const length of GAME_MONTH_LENGTHS) {
    if (day < length) break;
    day -= length;
    month++;
  }
  return { year, month, day: day + 1, hour, dayOfYear: dayIndex + 1 };
}
