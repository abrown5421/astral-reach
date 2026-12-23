// The dev clock's contract (AR-0040): local and test builds add one stored offset to server time,
// so timers can be tested without waiting. Skips are in game time (converted through the single
// game speed constant, AR-0003) or in real time, and the offset only grows until a reset.

import { z } from 'zod';
import { GameDateSchema } from '../time/calendar.js';
import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, MS_PER_SECOND } from '../time/constants.js';
import {
  gameDays,
  gameHours,
  gameMinutes,
  gameMonths,
  gameYears,
  toRealMs,
  type GameDuration,
} from '../time/duration.js';
import { GalaxyIdSchema } from '../galaxy/index.js';

/** The longest single skip: 3,650 real days (about 10 real years), far past any timer, well inside safe integers. */
export const DEV_CLOCK_MAX_SKIP_MS = 3650 * MS_PER_DAY;

const amount = z.number().finite().nonnegative().optional();

/** At least one amount above zero. */
const someTime = (parts: Record<string, number | undefined>) =>
  Object.values(parts).some((value) => value !== undefined && value > 0);
const NOTHING = 'Give at least one amount above zero.';

export const DevClockSkipRequestSchema = z.union([
  z.strictObject({
    game: z
      .strictObject({
        years: amount,
        months: amount,
        days: amount,
        hours: amount,
        minutes: amount,
      })
      .refine(someTime, NOTHING),
  }),
  z.strictObject({
    real: z
      .strictObject({ days: amount, hours: amount, minutes: amount, seconds: amount })
      .refine(someTime, NOTHING),
  }),
]);
export type DevClockSkipRequest = z.infer<typeof DevClockSkipRequestSchema>;

/** How many real milliseconds a skip moves the clock (rounded up to whole milliseconds). */
export function devClockSkipMs(skip: DevClockSkipRequest): number {
  if ('game' in skip) {
    const { years = 0, months = 0, days = 0, hours = 0, minutes = 0 } = skip.game;
    const total =
      gameYears(years) +
      gameMonths(months) +
      gameDays(days) +
      gameHours(hours) +
      gameMinutes(minutes);
    return Math.ceil(toRealMs(total as GameDuration));
  }
  const { days = 0, hours = 0, minutes = 0, seconds = 0 } = skip.real;
  return Math.ceil(
    days * MS_PER_DAY + hours * MS_PER_HOUR + minutes * MS_PER_MINUTE + seconds * MS_PER_SECOND,
  );
}

/** `GET /api/dev/clock` and the skip and reset answers. */
export const DevClockResponseSchema = z.strictObject({
  /** The system clock, epoch ms. */
  realTime: z.number().int(),
  /** The stored offset, ms; zero or more. */
  offset: z.number().int().nonnegative(),
  /** What the API uses as "now": real time plus the offset. */
  serverTime: z.number().int(),
  /** With `?galaxyId=`: that galaxy's game date at server time (each galaxy has its own calendar). */
  galaxy: z.strictObject({ galaxyId: GalaxyIdSchema, gameDate: GameDateSchema }).nullable(),
});
export type DevClockResponse = z.infer<typeof DevClockResponseSchema>;
