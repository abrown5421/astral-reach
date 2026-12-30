// Favor fading (AR-0119; 0099 F1, F2): toward each holder's rest point, halving the distance every
// 7 game years (7 real days), computed in closed form, the same in one step as in many.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR, gameYears, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  changeFavor,
  favorOf,
  favorRecordAt,
  favorValue,
  favorWith,
  markAriDefected,
  restPointAt,
  shiftRestPoint,
  type FavorRecord,
} from './index.js';

const WEEK = 7 * MS_PER_DAY;

const record = (value: number, kind: FavorRecord['kind'] = 'internal-faction'): FavorRecord => ({
  kind,
  value,
  setAt: T0,
});

/** The record brought up to date at every step: the same as one read at the end. */
function stepped(start: FavorRecord, until: number, step: number): FavorRecord {
  let r = start;
  for (let t = start.setAt + step; t < until; t += step) r = favorRecordAt(r, t);
  return favorRecordAt(r, until);
}

describe('favor fading (AR-0119)', () => {
  it('halves the distance to the rest point every 7 game years (7 real days)', () => {
    expect(toRealMs(tuning.favor.fadeHalfLife.value)).toBe(WEEK);
    expect(tuning.favor.fadeHalfLife.value).toBe(gameYears(7));
    expect(favorValue(record(90), T0 + WEEK)).toBeCloseTo(70, 9);
    expect(favorValue(record(90), T0 + 2 * WEEK)).toBeCloseTo(60, 9);
    expect(favorValue(record(10), T0 + WEEK)).toBeCloseTo(30, 9);
    // A.R.I. rests at Friendly (60) before defection.
    expect(favorValue(record(75, 'ari'), T0 + WEEK)).toBeCloseTo(67.5, 9);
    expect(favorValue(record(20, 'ari'), T0 + WEEK)).toBeCloseTo(40, 9);
    expect(favorValue(record(80, 'enclave'), T0 + WEEK)).toBeCloseTo(65, 9);
    expect(tuning.favor.restPoints.source).toEqual({ settled: '0099' });
  });

  it('gives the same value in one step as in many, over hours, days and weeks', () => {
    for (const [until, step] of [
      [T0 + 6 * MS_PER_HOUR, MS_PER_HOUR / 4],
      [T0 + 5 * MS_PER_DAY, MS_PER_HOUR],
      [T0 + 6 * WEEK, MS_PER_DAY],
    ] as const) {
      const once = favorValue(record(95), until);
      expect(stepped(record(95), until, step).value).toBeCloseTo(once, 9);
      expect(stepped(record(3), until, step).value).toBeCloseTo(favorValue(record(3), until), 9);
    }
  });

  it('approaches the rest point but never crosses it', () => {
    for (const days of [1, 7, 30, 400, 4000]) {
      const at = T0 + days * MS_PER_DAY;
      expect(favorValue(record(90), at)).toBeGreaterThanOrEqual(50);
      expect(favorValue(record(10), at)).toBeLessThanOrEqual(50);
    }
    expect(favorValue(record(90), T0 + 4000 * MS_PER_DAY)).toBeCloseTo(50, 6);
    expect(favorValue(record(50), T0 + WEEK)).toBe(50);
  });

  it('starts every change from the faded value, and stores it with the time of the change', () => {
    const state = withCrew(departmentsGalaxy(), 90);
    const changed = changeFavor(state, 'a', 'crew', 5, {
      source: 'deliberate',
      reason: 'test-change',
      now: T0 + WEEK,
    });
    const crew = favorOf(changed.state, 'a').holders['crew'] as FavorRecord;
    expect(crew.value).toBeCloseTo(75, 9);
    expect(crew.setAt).toBe(T0 + WEEK);
    expect(favorOf(changed.state, 'a').log.at(-1)?.applied).toBeCloseTo(5, 9);
  });

  it('caps one event from the faded value', () => {
    // 90 fades to 70 (Friendly) in a week; a −40 change stops at the bottom of Neutral.
    const changed = changeFavor(withCrew(departmentsGalaxy(), 90), 'a', 'crew', -40, {
      source: 'deliberate',
      reason: 'test-change',
      now: T0 + WEEK,
    });
    expect(favorWith(changed.state, 'a', 'crew', T0 + WEEK)).toBe(42.86);
  });
});

describe('rest shifts', () => {
  it('move the rest point for a time, then fading heads back to Neutral', () => {
    const until = T0 + 90 * MS_PER_DAY;
    const state = shiftRestPoint(
      withCrew(departmentsGalaxy(), 60),
      'a',
      'crew',
      { by: -15, until },
      T0,
    );
    const crew = favorOf(state, 'a').holders['crew'] as FavorRecord;
    expect(restPointAt(crew, T0)).toBe(35);
    expect(restPointAt(crew, until)).toBe(50);
    expect(favorValue(crew, T0 + WEEK)).toBeCloseTo(47.5, 9);
    // By day 90 it is all but at 35; a week later it is halfway back toward 50.
    const at90 = favorValue(crew, until);
    expect(at90).toBeCloseTo(35, 2);
    expect(favorValue(crew, until + WEEK)).toBeCloseTo(50 + (at90 - 50) / 2, 9);
    // The same stepping across the shift's end.
    expect(stepped(crew, until + 3 * WEEK, MS_PER_DAY).value).toBeCloseTo(
      favorValue(crew, until + 3 * WEEK),
      9,
    );
    // A shift that has ended is dropped the next time the record is brought up to date.
    expect(favorRecordAt(crew, until + 1).restShifts).toBeUndefined();
    expect(favorRecordAt(crew, until - 1).restShifts).toEqual([{ by: -15, until }]);
  });
});

describe('A.R.I. after defection (0080)', () => {
  it('no longer fades and never rises', () => {
    let state = changeFavor(departmentsGalaxy(), 'a', 'ari', -65, {
      source: 'deliberate',
      reason: 'test-change',
      now: T0,
    }).state;
    state = markAriDefected(state, 'a', T0);
    expect(favorWith(state, 'a', 'ari', T0 + 30 * MS_PER_DAY)).toBe(10);
    const later = T0 + 30 * MS_PER_DAY;
    const up = changeFavor(state, 'a', 'ari', 20, {
      source: 'deliberate',
      reason: 'test-change',
      now: later,
    });
    expect(favorWith(up.state, 'a', 'ari', later)).toBe(10);
    expect(favorOf(up.state, 'a').log.at(-1)).toMatchObject({ requested: 20, applied: 0 });
    const down = changeFavor(up.state, 'a', 'ari', -5, {
      source: 'deliberate',
      reason: 'test-change',
      now: later,
    });
    expect(favorWith(down.state, 'a', 'ari', later + WEEK)).toBe(5);
  });
});

function withCrew(state: GalaxyState, value: number): GalaxyState {
  const favor = favorOf(state, 'a');
  return {
    ...state,
    favor: {
      ...state.favor,
      a: { ...favor, holders: { ...favor.holders, crew: record(value) } },
    },
  };
}
