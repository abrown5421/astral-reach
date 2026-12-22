// Game durations and their conversion to real time (0013).
//
// A GameDuration is a non-negative number of game milliseconds. Builders and conversions keep full
// precision and round only at the end: toRealMs rounds once to whole real milliseconds, so timer
// end times computed as `startedAt + toRealMs(duration)` stay exact and reproducible.

import { z } from 'zod';
import {
  GAME_MS_PER_MONTH,
  GAME_MS_PER_YEAR,
  GAME_SPEED,
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
} from './constants.js';
import { TimeError } from './errors.js';

/** A length of game time in game milliseconds. Game rules express durations this way (0013). */
export const GameDurationSchema = z.number().finite().nonnegative().brand<'GameDuration'>();
export type GameDuration = z.infer<typeof GameDurationSchema>;

/** A real moment: integer milliseconds since the Unix epoch, always passed in (never read from a clock). */
export const RealTimestampSchema = z.number().int();
export type RealTimestamp = z.infer<typeof RealTimestampSchema>;

/** A length of real time in milliseconds. */
export const RealDurationSchema = z.number().finite().nonnegative();
export type RealDuration = z.infer<typeof RealDurationSchema>;

function amount(value: number, unit: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new TimeError(
      'INVALID_DURATION',
      `A duration needs a finite, non-negative ${unit} (got ${value}).`,
    );
  }
  return value;
}

function build(value: number, unit: string, msPerUnit: number): GameDuration {
  return (amount(value, unit) * msPerUnit) as GameDuration;
}

/** `n` game years. */
export const gameYears = (n: number): GameDuration => build(n, 'number of years', GAME_MS_PER_YEAR);
/** `n` game months, each one twelfth of a year (0104). */
export const gameMonths = (n: number): GameDuration =>
  build(n, 'number of months', GAME_MS_PER_MONTH);
/** `n` game days. */
export const gameDays = (n: number): GameDuration => build(n, 'number of days', MS_PER_DAY);
/** `n` game hours. */
export const gameHours = (n: number): GameDuration => build(n, 'number of hours', MS_PER_HOUR);
/** `n` game minutes. */
export const gameMinutes = (n: number): GameDuration =>
  build(n, 'number of minutes', MS_PER_MINUTE);

/** The real time a game duration takes, rounded once to whole milliseconds. */
export function toRealMs(duration: GameDuration): number {
  return Math.round(amount(duration, 'game duration') / GAME_SPEED);
}

/** The game time that passes during `realMs` real milliseconds. Exact, no rounding. */
export function toGameDuration(realMs: number): GameDuration {
  return (amount(realMs, 'real duration') * GAME_SPEED) as GameDuration;
}
