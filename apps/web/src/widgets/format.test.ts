import { gameDays, gameMonths, gameYears, toRealMs } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import {
  formatAmount,
  formatGameDate,
  formatGameDuration,
  formatGameSpan,
  formatNumber,
  formatRealRemaining,
  remainingAt,
} from './format';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatRealRemaining', () => {
  it.each([
    [5 * SECOND, '5s'],
    [13 * MINUTE + 5 * SECOND, '13m 05s'],
    [4 * HOUR + 13 * MINUTE + 5 * SECOND, '4h 13m 05s'],
    [2 * DAY + 4 * HOUR + 13 * MINUTE + 59 * SECOND, '2d 04h 13m'],
    [0, '0s'],
  ])('%i ms left reads %s', (ms, text) => {
    expect(formatRealRemaining(remainingAt(1_000_000 + ms, 1_000_000))).toBe(text);
  });
});

describe('formatGameDuration', () => {
  it('formats a game duration exactly, without a round trip through real time', () => {
    expect(formatGameDuration(gameDays(10))).toBe('10 days');
    expect(formatGameDuration(gameDays(1))).toBe('1 day');
  });
});

describe('formatGameSpan', () => {
  it('uses the sim helpers: one real day is one game year', () => {
    expect(formatGameSpan(DAY)).toBe('1 year');
    expect(formatGameSpan(toRealMs(gameYears(3)) + toRealMs(gameMonths(2)))).toBe(
      '3 years 2 months',
    );
    expect(formatGameSpan(toRealMs(gameDays(5)))).toBe('5 days');
  });

  it('shows the two largest units and says when there is almost nothing left', () => {
    expect(formatGameSpan(toRealMs(gameYears(1)) + toRealMs(gameDays(3)))).toBe('1 year 3 days');
    expect(formatGameSpan(1)).toBe('under a game minute');
  });
});

describe('formatGameDate', () => {
  it('writes the calendar with numbered months and 24-hour days (0104)', () => {
    expect(formatGameDate({ year: 3, month: 4, day: 12, hour: 7, dayOfYear: 102 })).toBe(
      'Year 3, month 4, day 12, 07:00',
    );
  });
});

describe('formatNumber and formatAmount', () => {
  it.each([
    [12480, '12,480'],
    [100.4, '100'],
    [99.96, '100'],
    [37.5, '37.5'],
    [37.04, '37'],
    [0.44, '0.4'],
    [-1250, '-1,250'],
  ])('%d reads %s', (value, text) => {
    expect(formatNumber(value)).toBe(text);
  });

  it('adds the unit, with a singular for words', () => {
    expect(formatAmount(25, 'kg')).toBe('25 kg');
    expect(formatAmount(1, { one: 'Medpac', other: 'Medpacs' })).toBe('1 Medpac');
    expect(formatAmount(30, { one: 'Medpac', other: 'Medpacs' })).toBe('30 Medpacs');
    expect(formatAmount(1250, 'A.R.I. Credits')).toBe('1,250 A.R.I. Credits');
  });
});
