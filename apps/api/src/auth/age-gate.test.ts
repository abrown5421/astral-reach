// The age gate's arithmetic and the date-of-birth schema (AR-0027).

import { AgeGateSchema, DateOfBirthSchema } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { isAdult } from './age-gate.js';

const at = (iso: string) => Date.parse(iso);

describe('isAdult', () => {
  it('turns true on the 18th birthday', () => {
    // 23:00 on the 15th at UTC+14, so still the 15th everywhere.
    const now = at('2026-06-15T09:00:00Z');
    expect(isAdult('2008-06-15', now)).toBe(true);
    expect(isAdult('2008-06-16', now)).toBe(false);
    expect(isAdult('2008-07-01', now)).toBe(false);
    expect(isAdult('1950-01-01', now)).toBe(true);
    expect(isAdult('2020-01-01', now)).toBe(false);
  });

  it('counts the birthday from the earliest time zone (UTC+14)', () => {
    // 10:00 UTC on the 14th is already the 15th at UTC+14.
    expect(isAdult('2008-06-15', at('2026-06-14T10:00:00Z'))).toBe(true);
    expect(isAdult('2008-06-15', at('2026-06-14T09:59:59Z'))).toBe(false);
  });

  it('treats a 29 February birthday as reached on 1 March in other years', () => {
    expect(isAdult('2008-02-29', at('2026-02-28T00:00:00Z'))).toBe(false);
    expect(isAdult('2008-02-29', at('2026-03-01T00:00:00Z'))).toBe(true);
  });
});

describe('DateOfBirthSchema', () => {
  it('accepts real dates', () => {
    for (const date of ['2000-01-31', '2000-02-29', '1999-12-31', '1900-01-01']) {
      expect(DateOfBirthSchema.safeParse(date).success).toBe(true);
    }
  });

  it('refuses malformed and impossible dates', () => {
    for (const date of [
      '2001-02-29',
      '2000-13-01',
      '2000-04-31',
      '2000-1-1',
      '1899-12-31',
      'x',
      '',
    ]) {
      expect(DateOfBirthSchema.safeParse(date).success).toBe(false);
    }
  });

  it('never mentions an age in its messages', () => {
    const result = AgeGateSchema.safeParse({ dateOfBirth: 'soon', termsVersion: '1' });
    const messages = result.error?.issues.map((issue) => issue.message) ?? [];
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.join(' ')).not.toMatch(/\d|\bage\b|adult|old|young/i);
  });
});
