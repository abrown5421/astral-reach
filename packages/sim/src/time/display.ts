// Structured values for the UI to format (E05). Nothing here builds or localizes strings.

import {
  GAME_MS_PER_MONTH,
  GAME_MS_PER_YEAR,
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  MS_PER_SECOND,
} from './constants.js';
import { GameDurationSchema, RealTimestampSchema, type GameDuration } from './duration.js';
import { TimeError } from './errors.js';

/** A game duration split into whole units (months are one twelfth of a year, 0104). */
export interface GameDurationParts {
  readonly years: number;
  readonly months: number;
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
}

/** Real time left until an end time, split into whole units. */
export interface RealTimeRemaining {
  /** Whole milliseconds left; 0 once the end time has passed. */
  readonly totalMs: number;
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  /** True when the end time has been reached. */
  readonly done: boolean;
}

/** Splits a game duration into years, months, days, hours and minutes (each rounded down). */
export function gameDurationParts(duration: GameDuration): GameDurationParts {
  if (!GameDurationSchema.safeParse(duration).success) {
    throw new TimeError(
      'INVALID_DURATION',
      `A duration must be finite and non-negative (got ${duration}).`,
    );
  }
  let rest: number = duration;
  const take = (unit: number): number => {
    const whole = Math.floor(rest / unit);
    rest -= whole * unit;
    return whole;
  };
  return {
    years: take(GAME_MS_PER_YEAR),
    months: take(GAME_MS_PER_MONTH),
    days: take(MS_PER_DAY),
    hours: take(MS_PER_HOUR),
    minutes: take(MS_PER_MINUTE),
  };
}

/** Real time left from `nowMs` until `endMs` (both epoch milliseconds, passed in). */
export function realTimeRemaining(endMs: number, nowMs: number): RealTimeRemaining {
  for (const [name, value] of [
    ['endMs', endMs],
    ['nowMs', nowMs],
  ] as const) {
    if (!RealTimestampSchema.safeParse(value).success) {
      throw new TimeError(
        'INVALID_TIMESTAMP',
        `${name} must be integer epoch milliseconds (got ${value}).`,
      );
    }
  }
  const totalMs = Math.max(0, endMs - nowMs);
  let rest = totalMs;
  const take = (unit: number): number => {
    const whole = Math.floor(rest / unit);
    rest -= whole * unit;
    return whole;
  };
  return {
    totalMs,
    days: take(MS_PER_DAY),
    hours: take(MS_PER_HOUR),
    minutes: take(MS_PER_MINUTE),
    seconds: take(MS_PER_SECOND),
    done: totalMs === 0,
  };
}
