import { describe, expect, it } from 'vitest';
import {
  GAME_DAYS_PER_YEAR,
  GAME_MONTH_LENGTHS,
  GAME_MONTHS_PER_YEAR,
  GAME_SPEED,
  gameDateAt,
  gameDays,
  gameDurationParts,
  gameHours,
  gameMinutes,
  gameMonths,
  gameYears,
  GameDurationSchema,
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  MS_PER_SECOND,
  realTimeRemaining,
  TimeError,
  toGameDuration,
  toRealMs,
  type GameDuration,
} from './index.js';

const START = 1_767_225_600_000; // an arbitrary galaxy start, epoch milliseconds
const REAL_WEEK = 7 * MS_PER_DAY;

function expectTimeError(fn: () => unknown, code: TimeError['code']): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(TimeError);
    expect((error as TimeError).code).toBe(code);
    return;
  }
  expect.fail(`expected TimeError ${code}`);
}

describe('the 0013 table', () => {
  it('1 real minute ≈ 6 game hours', () => {
    expect(toGameDuration(MS_PER_MINUTE) / gameHours(1)).toBeCloseTo(6.08, 2);
  });
  it('1 real hour ≈ 15.2 game days', () => {
    expect(toGameDuration(MS_PER_HOUR) / gameDays(1)).toBeCloseTo(15.21, 2);
  });
  it('6 real hours = 3 game months', () => {
    expect(toGameDuration(6 * MS_PER_HOUR)).toBe(gameMonths(3));
    expect(toRealMs(gameMonths(3))).toBe(6 * MS_PER_HOUR);
  });
  it('1 real day = 1 game year', () => {
    expect(toGameDuration(MS_PER_DAY)).toBe(gameYears(1));
    expect(toRealMs(gameYears(1))).toBe(MS_PER_DAY);
  });
  it('1 real week = 7 game years', () => {
    expect(toGameDuration(REAL_WEEK)).toBe(gameYears(7));
  });
});

describe('constants', () => {
  it('month lengths sum to a year', () => {
    expect(GAME_MONTH_LENGTHS).toHaveLength(GAME_MONTHS_PER_YEAR);
    expect(GAME_MONTH_LENGTHS.reduce((a, b) => a + b, 0)).toBe(GAME_DAYS_PER_YEAR);
  });
  it('builders agree with each other', () => {
    expect(gameDays(1)).toBe(gameHours(24));
    expect(gameHours(1)).toBe(gameMinutes(60));
    expect(gameYears(1)).toBe(gameMonths(GAME_MONTHS_PER_YEAR));
    expect(gameYears(1)).toBe(gameDays(GAME_DAYS_PER_YEAR));
  });
});

describe('round trips', () => {
  it('game → real → game stays within 1 real ms', () => {
    const samples: GameDuration[] = [
      gameMinutes(1),
      gameHours(7.5),
      gameDays(3),
      gameMonths(3),
      gameMonths(0.37),
      gameYears(80),
      gameYears(1234.5678),
    ];
    for (let i = 1; i < 2000; i++) samples.push(gameMinutes(i * 17.3));
    for (const duration of samples) {
      const real = toRealMs(duration);
      expect(Number.isInteger(real)).toBe(true);
      const back = toGameDuration(real);
      expect(Math.abs(back - duration) / GAME_SPEED).toBeLessThanOrEqual(0.5);
    }
  });

  it('real → game → real is exact for whole milliseconds', () => {
    for (const real of [0, 1, 999, MS_PER_MINUTE, 6 * MS_PER_HOUR, 30 * MS_PER_DAY, 123_456_789]) {
      expect(toRealMs(toGameDuration(real))).toBe(real);
    }
  });

  it('rounds only once, at the end', () => {
    // Three thirds of a game minute add up before converting, not after.
    const third = gameMinutes(1 / 3);
    const sum = (third + third + third) as GameDuration;
    expect(toRealMs(sum)).toBe(toRealMs(gameMinutes(1)));
  });
});

describe('the game calendar (0104)', () => {
  const at = (realOffsetMs: number) => gameDateAt(START, START + realOffsetMs);

  it('starts at Year 1, month 1, day 1, hour 0', () => {
    expect(at(0)).toEqual({ year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 });
  });

  it('gives the right dates for known offsets', () => {
    expect(at(MS_PER_MINUTE)).toMatchObject({ year: 1, month: 1, day: 1, hour: 6 });
    expect(at(MS_PER_HOUR)).toMatchObject({ year: 1, month: 1, day: 16, hour: 5 });
    expect(at(6 * MS_PER_HOUR)).toEqual({ year: 1, month: 4, day: 2, hour: 6, dayOfYear: 92 });
    expect(at(MS_PER_DAY - 1)).toEqual({
      year: 1,
      month: 12,
      day: 31,
      hour: 23,
      dayOfYear: GAME_DAYS_PER_YEAR,
    });
    expect(at(MS_PER_DAY)).toEqual({ year: 2, month: 1, day: 1, hour: 0, dayOfYear: 1 });
    expect(at(REAL_WEEK)).toMatchObject({ year: 8, month: 1, day: 1 });
    expect(at(1000 * MS_PER_DAY + 12 * MS_PER_HOUR)).toEqual({
      year: 1001,
      month: 7,
      day: 2,
      hour: 12,
      dayOfYear: 183,
    });
  });

  it('starts every year on day 1 across many years', () => {
    for (let k = 0; k <= 5000; k += 7) {
      expect(at(k * MS_PER_DAY)).toEqual({ year: k + 1, month: 1, day: 1, hour: 0, dayOfYear: 1 });
    }
  });

  it('walks every day of the year through the right months', () => {
    let month = 1;
    let day = 1;
    for (let d = 0; d < GAME_DAYS_PER_YEAR; d++) {
      const date = at(Math.ceil(gameDays(d) / GAME_SPEED));
      expect(date).toMatchObject({ year: 1, month, day, dayOfYear: d + 1 });
      day++;
      if (day > (GAME_MONTH_LENGTHS[month - 1] as number)) {
        day = 1;
        month++;
      }
    }
  });

  it('works the same for any start time', () => {
    const offset = 3 * MS_PER_DAY + 5 * MS_PER_HOUR;
    expect(gameDateAt(0, offset)).toEqual(gameDateAt(START, START + offset));
  });

  it('rejects times before the start and non-integer timestamps', () => {
    expectTimeError(() => gameDateAt(START, START - 1), 'BEFORE_START');
    expectTimeError(() => gameDateAt(START, START + 0.5), 'INVALID_TIMESTAMP');
    expectTimeError(() => gameDateAt(Number.NaN, START), 'INVALID_TIMESTAMP');
  });
});

describe('display helpers', () => {
  it('splits a game duration into whole units', () => {
    const duration = (gameYears(2) +
      gameMonths(3) +
      gameDays(4) +
      gameHours(5) +
      gameMinutes(6)) as GameDuration;
    expect(gameDurationParts(duration)).toEqual({
      years: 2,
      months: 3,
      days: 4,
      hours: 5,
      minutes: 6,
    });
    expect(gameDurationParts(toGameDuration(6 * MS_PER_HOUR))).toEqual({
      years: 0,
      months: 3,
      days: 0,
      hours: 0,
      minutes: 0,
    });
  });

  it('gives the real time remaining, clamped at zero', () => {
    const end = START + MS_PER_DAY + 2 * MS_PER_HOUR + 3 * MS_PER_MINUTE + 4 * MS_PER_SECOND + 5;
    expect(realTimeRemaining(end, START)).toEqual({
      totalMs: end - START,
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 4,
      done: false,
    });
    expect(realTimeRemaining(START, START + 10)).toEqual({
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      done: true,
    });
  });

  it('pairs a game duration with its real time', () => {
    const survey = gameMonths(3);
    const end = START + toRealMs(survey);
    expect(realTimeRemaining(end, START)).toMatchObject({ hours: 6, done: false });
  });
});

describe('input guards', () => {
  it('rejects negative or non-finite durations', () => {
    expectTimeError(() => gameYears(-1), 'INVALID_DURATION');
    expectTimeError(() => gameDays(Number.NaN), 'INVALID_DURATION');
    expectTimeError(() => gameHours(Number.POSITIVE_INFINITY), 'INVALID_DURATION');
    expectTimeError(() => toGameDuration(-5), 'INVALID_DURATION');
    expectTimeError(() => toRealMs(-1 as GameDuration), 'INVALID_DURATION');
    expectTimeError(() => gameDurationParts(-1 as GameDuration), 'INVALID_DURATION');
    expectTimeError(() => realTimeRemaining(0.5, 0), 'INVALID_TIMESTAMP');
  });

  it('validates durations with Zod', () => {
    expect(GameDurationSchema.parse(gameDays(2))).toBe(gameDays(2));
    expect(GameDurationSchema.safeParse(-1).success).toBe(false);
  });
});
