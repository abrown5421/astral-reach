// Internal factions (AR-0121; 0079, 0099 F5): emergence, influence, combined favor, wants and
// objections, and crew morale.

import { describe, expect, it } from 'vitest';
import { moraleFactor, taskDuration } from '../departments/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { gameDays } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  changeFavor,
  COMBINED_FAVOR_TIER_CHANGED_EVENT,
  emergeFaction,
  FACTION_CONCERNS,
  FACTION_EMERGED_EVENT,
  FACTION_FOR_TRIGGER,
  FACTION_PROFILES,
  FACTION_TRIGGERS,
  factionInfluence,
  factionsConcernedWith,
  favorOf,
  favorWith,
  influenceWeights,
  INTERNAL_FACTION_TYPES,
  peopleFavor,
  type FavorRecord,
} from './index.js';

const record = (value = 50): FavorRecord => ({ kind: 'internal-faction', value, setAt: T0 });
const sum = (weights: Readonly<Record<string, number>>) =>
  Object.values(weights).reduce((a, b) => a + b, 0);

describe('faction emergence (0079 63a)', () => {
  it('starts with the Crew and the A.R.I. Loyalists only', () => {
    const ids = Object.keys(favorOf(departmentsGalaxy(), 'a').holders);
    expect(ids.sort()).toEqual(['ari', 'ari-loyalists', 'crew']);
  });

  it('brings each faction on its trigger, at its starting favor, with an event', () => {
    let state = departmentsGalaxy();
    const starts: Record<string, number> = {};
    for (const trigger of FACTION_TRIGGERS) {
      const done = emergeFaction(state, 'a', trigger, T0);
      state = done.state;
      const id = done.holderId as string;
      starts[id] = favorWith(state, 'a', id, T0) as number;
      expect(done.events[0]).toEqual({
        kind: FACTION_EMERGED_EVENT,
        commanderId: 'a',
        data: {
          holderId: id,
          factionType: FACTION_FOR_TRIGGER[trigger],
          trigger,
          favor: starts[id],
        },
      });
    }
    expect(starts).toEqual({
      colonists: 55,
      academy: 50,
      guilds: 50,
      guard: 50,
      exchange: 50,
      remembrance: 50,
      frontier: 50,
      'conquered-1': 20,
    });
  });

  it('brings a faction once, but a new conquered people with every conquest', () => {
    const once = emergeFaction(departmentsGalaxy(), 'a', 'first-trade', T0);
    const again = emergeFaction(once.state, 'a', 'first-trade', T0 + 1);
    expect(again).toEqual({ state: once.state, events: [], holderId: null });
    const first = emergeFaction(once.state, 'a', 'conquest', T0);
    const second = emergeFaction(first.state, 'a', 'conquest', T0);
    expect([first.holderId, second.holderId]).toEqual(['conquered-1', 'conquered-2']);
  });

  it('announces a change in the combined tier a new faction brings', () => {
    // Crew and Loyalists at 60 (Friendly); a Guard at 50 pulls the average into Neutral.
    const done = emergeFaction(departmentsGalaxy(), 'a', 'first-defense-force', T0);
    expect(peopleFavor(done.state, 'a', T0)).toBeCloseTo((20 * 60 + 10 * 60 + 15 * 50) / 45, 9);
    expect(done.events.map((e) => e.kind)).toEqual([
      FACTION_EMERGED_EVENT,
      COMBINED_FAVOR_TIER_CHANGED_EVENT,
    ]);
  });
});

describe('influence (0079 63c, 0099 F5)', () => {
  const holders = { crew: record(), 'ari-loyalists': record(), guard: record() };

  it('is 60% population share and 40% role clout, summing to 100%', () => {
    const weights = influenceWeights(holders, { crew: 90, 'ari-loyalists': 10, guard: 100 });
    // Clout 20, 10, 15 of 45; population 90, 10, 100 of 200.
    expect(weights['crew']).toBeCloseTo(0.6 * (90 / 200) + 0.4 * (20 / 45), 12);
    expect(weights['guard']).toBeCloseTo(0.6 * (100 / 200) + 0.4 * (15 / 45), 12);
    expect(sum(weights)).toBeCloseTo(1, 12);
    expect(tuning.favor.influenceShares.value).toEqual({ population: 0.6, clout: 0.4 });
    expect(tuning.favor.influenceShares.source).toEqual({ settled: '0099' });
  });

  it('counts only factions the Commander has, and role clout alone until there are people', () => {
    const weights = influenceWeights(holders, { colonists: 1_000 });
    expect(weights).toEqual({ crew: 20 / 45, 'ari-loyalists': 10 / 45, guard: 15 / 45 });
    expect(factionInfluence(departmentsGalaxy(), 'a')).toEqual({
      crew: 2 / 3,
      'ari-loyalists': 1 / 3,
    });
  });

  it('weighs conquered peoples by their people alone (no clout)', () => {
    const weights = influenceWeights(
      { ...holders, 'conquered-1': record(20) },
      { crew: 100, 'conquered-1': 100 },
    );
    expect(weights['conquered-1']).toBeCloseTo(0.6 * 0.5, 12);
    expect(sum(weights)).toBeCloseTo(1, 12);
  });

  it('makes the combined favor the influence-weighted average, with its tier', () => {
    let state = emergeFaction(departmentsGalaxy(), 'a', 'first-defense-force', T0).state;
    state = changeFavor(state, 'a', 'guard', 30, {
      source: 'deliberate',
      reason: 'test-change',
      now: T0,
    }).state;
    const weights = factionInfluence(state, 'a');
    const expected =
      (weights['crew'] as number) * 60 +
      (weights['ari-loyalists'] as number) * 60 +
      (weights['guard'] as number) * 80;
    expect(peopleFavor(state, 'a', T0)).toBeCloseTo(expected, 12);
  });
});

describe('wants and objections (0079 63b)', () => {
  it('gives every faction wants and objections from the known concerns', () => {
    for (const type of INTERNAL_FACTION_TYPES) {
      const { wants, objectsTo } = FACTION_PROFILES[type];
      expect(wants.length).toBeGreaterThan(0);
      expect(objectsTo.length).toBeGreaterThan(0);
      for (const c of [...wants, ...objectsTo]) expect(FACTION_CONCERNS).toContain(c);
    }
  });

  it('names the factions a concern pulls between', () => {
    expect(factionsConcernedWith('supporting-ari')).toEqual({
      want: ['ari-loyalists'],
      objectTo: ['crew'],
    });
    expect(factionsConcernedWith('atrocities')).toEqual({ want: [], objectTo: ['remembrance'] });
  });
});

describe('crew morale (0079, 0055 46f)', () => {
  it('is favor with the Crew: neutral at 50, at the bounds at 0 and 100', () => {
    const [fast, slow] = tuning.departments.moraleFactorBounds.value;
    expect(moraleFactor(50)).toBe(1);
    expect(moraleFactor(100)).toBe(fast);
    expect(moraleFactor(0)).toBe(slow);
    expect(moraleFactor(75)).toBeCloseTo((1 + fast) / 2, 12);
    expect(moraleFactor(null)).toBe(1);
  });

  it('reaches the duration formula', () => {
    const state = departmentsGalaxy();
    const at60 = taskDuration(state, 'a', 'science', gameDays(10), T0);
    expect(at60.morale).toBeCloseTo(moraleFactor(60), 12);
    const low = changeFavor(state, 'a', 'crew', -15, {
      source: 'deliberate',
      reason: 'test-change',
      now: T0,
    }).state;
    const at45 = taskDuration(low, 'a', 'science', gameDays(10), T0);
    expect(at45.morale).toBeGreaterThan(1);
    expect(at45.duration).toBeGreaterThan(at60.duration);
  });
});
