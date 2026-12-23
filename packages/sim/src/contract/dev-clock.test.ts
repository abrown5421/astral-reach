import { describe, expect, it } from 'vitest';
import { GAME_DAYS_PER_YEAR, MS_PER_DAY, MS_PER_HOUR } from '../time/constants.js';
import { gameHours, toRealMs } from '../time/duration.js';
import { DevClockSkipRequestSchema, devClockSkipMs } from './dev-clock.js';

const skip = (body: unknown) => devClockSkipMs(DevClockSkipRequestSchema.parse(body));

describe('devClockSkipMs', () => {
  it('converts game time through the game speed constant', () => {
    // 1 game year is 1 real day (0013).
    expect(skip({ game: { years: 1 } })).toBe(MS_PER_DAY);
    expect(skip({ game: { months: 3 } })).toBe(Math.ceil(MS_PER_DAY / 4));
    expect(skip({ game: { days: GAME_DAYS_PER_YEAR } })).toBe(MS_PER_DAY);
    expect(skip({ game: { hours: 6 } })).toBe(toRealMs(gameHours(6)));
  });

  it('adds game parts together', () => {
    expect(skip({ game: { years: 1, days: GAME_DAYS_PER_YEAR } })).toBe(2 * MS_PER_DAY);
  });

  it('takes real time as given', () => {
    expect(skip({ real: { hours: 6 } })).toBe(6 * MS_PER_HOUR);
    expect(skip({ real: { days: 1, seconds: 1 } })).toBe(MS_PER_DAY + 1000);
  });

  it('refuses empty, zero, negative, mixed and unknown amounts', () => {
    for (const body of [
      {},
      { game: {} },
      { game: { hours: 0 } },
      { real: { hours: -1 } },
      { game: { hours: 1 }, real: { hours: 1 } },
      { game: { weeks: 1 } },
      { real: { months: 1 } },
    ]) {
      expect(DevClockSkipRequestSchema.safeParse(body).success, JSON.stringify(body)).toBe(false);
    }
  });
});
